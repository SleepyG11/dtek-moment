/**
 * @enum {string}
 */
const CITIES = {
	DNEPR: 'DNEPR',
	KYIV: 'KYIV',
};

/**
 * @type {Record<CITIES, string>}
 */
const CITY_SOURCES = {
	[CITIES.DNEPR]: 'https://www.dtek-dnem.com.ua/ua/shutdowns',
	[CITIES.KYIV]: 'https://www.dtek-dnem.com.ua/ua/shutdowns',
};

const CITY_NAMES = {
	[CITIES.DNEPR]: 'Дніпро',
	[CITIES.KYIV]: 'Київ',
};

module.exports = {
	CITIES,
	CITY_SOURCES,
	CITY_NAMES,
};
