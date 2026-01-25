const { CITIES, CITY_SOURCES } = require('../constants/cities.js');
const { POWER_STATES } = require('../constants/powerStates.js');
const puppeteer = require('puppeteer');

/**
 * @typedef CityScheduleManager.Schedule
 * @type {Record<string, POWER_STATES[]>}
 */
/**
 * @typedef CityScheduleManager.ActualizeResult
 * @type {{ schedule: CityScheduleManager.Schedule, changedGroups: string[], isNew: boolean }}
 */

class CityScheduleManager {
	DTEK_POWER_STATE = {
		['yes']: POWER_STATES.ON,
		['no']: POWER_STATES.OFF,
		['maybe']: POWER_STATES.MAYBE,
		['first']: POWER_STATES.OFF_ON,
		['second']: POWER_STATES.ON_OFF,
	};

	/**
	 * @param {CITIES} city
	 */
	constructor(city) {
		/**
		 * @type {CITIES}
		 */
		this.city = city;

		/**
		 * @type {{ today: CityScheduleManager.Schedule, tomorrow: CityScheduleManager.Schedule }}
		 */
		this.schedules = {
			today: this.getEmptyShedule(),
			tomorrow: this.getEmptyShedule(),
		};

		/**
		 * @type {number}
		 */
		this.lastUpdate = 0;
	}

	getGroups() {
		return ['1.1', '1.2', '2.1', '2.2', '3.1', '3.2', '4.1', '4.2', '5.1', '5.2', '6.1', '6.2'].sort((a, b) => Number(a) - Number(b));
	}

	/**
	 * @returns {CityScheduleManager.Schedule}
	 */
	getEmptyShedule() {
		const entries = this.getGroups().map((group) => {
			return [group, Array(24).fill(POWER_STATES.ON)];
		});
		return Object.fromEntries(entries);
	}

	/**
	 * @type {string}
	 */
	get source() {
		return CITY_SOURCES[this.city];
	}
	/**
	 * @param {puppeteer.Page} page
	 */
	async fetchSource(page) {
		await page.goto(this.source);
		await page.waitForSelector("#tableRenderElem", { timeout: 45000 });
		const html = await page.content();

		return this.processSourceData(html);
	}
	/**
	 * @param {string} rawData
	 */
	async processSourceData(rawData) {
		const todayResult = this.getEmptyShedule();
		const tomorrowResult = this.getEmptyShedule();

		const rawJsonMatch = rawData.match(/DisconSchedule\.fact \= (\{.+?\})<\/script>/);
		if (!rawJsonMatch) throw new Error('Cannot find schedule in ' + this.source);
		const parsedData = JSON.parse(rawData.match(rawJsonMatch[1]));

		Object.keys(parsedData.data).forEach((timestamp) => {
			const groupsData = parsedData.data[timestamp];
			const target = timestamp == parsedData.today ? todayResult : tomorrowResult;
			Object.keys(groupsData).forEach((group) => {
				const groupData = groupsData[group];
				const targetRow = target[group.replace('GPV', '')];
				Object.keys(groupData).forEach((index) => {
					targetRow[index - 1] = this.DTEK_POWER_STATE[groupData[index]];
				});
			});
		});

		// TODO: process parsed data

		return {
			today: todayResult,
			tomorrow: tomorrowResult,
		};
	}

	/**
	 * @param {CityScheduleManager.Schedule} scheduleA
	 * @param {CityScheduleManager.Schedule} scheduleB
	 */
	findChangedGroups(scheduleA, scheduleB) {
		return this.getGroups().filter((group) => {
			const dataA = scheduleA[group];
			const dataB = scheduleB[group];

			if (dataA.length !== dataB.length || dataA.length !== 24)
				throw new Error(`Mismatch of group array lengths: ${dataA.length} & ${dataB.length}`);

			return dataA.some((state, index) => dataB[index] != state);
		});
	}

	/**
	 * @param {playwright.Page} page
	 */
	async actualize(page) {
		const newData = await this.fetchSource(page);

		/**
		 * @type {{ today: CityScheduleManager.ActualizeResult, tomorrow: CityScheduleManager.ActualizeResult }}
		 */
		const result = {};

		['today', 'tomorrow'].forEach((index) => {
			let changedGroups = [];
			let isNew = false;

			const currentSchedule = this.schedules[index];
			const newSchedule = newData[index];

			if (!currentSchedule) {
				changedGroups = this.getGroups();
				isNew = true;
			} else {
				changedGroups = this.findChangedGroups(currentSchedule, newSchedule);
			}

			this.schedules[index] = newSchedule;

			result[index] = {
				schedule: newSchedule,
				changedGroups,
				isNew,
			};
		});

		this.lastUpdate = Date.now();

		return result;
	}

	moveToTomorrow() {
		this.schedules.today = this.schedules.tomorrow;
		this.schedules.tomorrow = null;
	}

	getSchedules() {
		return this.schedules;
	}
	getTodaySchedule() {
		return this.schedules.today;
	}
	getTomorrowSchedule() {
		return this.schedules.tomorrow;
	}
}

class SchedulesManager {
	constructor() {
		/**
		 * @type {Map<CITIES, CityScheduleManager>}
		 */
		this.cities = new Map();

		this.cities.set(CITIES.DNEPR, new CityScheduleManager(CITIES.DNEPR));
		this.cities.set(CITIES.KYIV, new CityScheduleManager(CITIES.KYIV));

		this.lastUpdate = 0;

        this.browser = puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--no-zygote', '--disable-dev-shm-usage'] })
	}

	/**
	 * @returns {Promise<Record<CITIES, { today: CityScheduleManager.ActualizeResult, tomorrow: CityScheduleManager.ActualizeResult }>>}
	 */
	async actualize(start) {
		if (Date.now() - this.lastUpdate < 1000 * 60 * 5) return;
		this.lastUpdate = Date.now();

		const browser = await this.browser;
        
		const actualizeEntries = await Promise.all(
            Array.from(this.cities.values()).map(async (city) => {
                const context = await browser.createBrowserContext();
				const page = await context.newPage();
                const data = await city.actualize(page).finally(async () => {
                    return context.close();
                });
				return [city.city, data];
			})
		);

		return Object.fromEntries(actualizeEntries);
	}

	moveToTomorrow() {
		this.cities.forEach((city) => city.moveToTomorrow());
	}

	getCities() {
		return Object.fromEntries(this.cities.entries());
	}
	getCity(city) {
		return this.cities.get(city);
	}
}


module.exports = {
	CityScheduleManager,
	SchedulesManager,
};
