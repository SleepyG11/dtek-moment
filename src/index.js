const { SchedulesManager } = require('./schedules/manager.js');
const cron = require('node-cron');
const { Telegraf, Markup } = require('telegraf');
const { POWER_STATES_ICONS } = require('./constants/powerStates.js');
const { CITY_NAMES } = require('./constants/cities.js');
const { DateTime } = require("luxon");

const manager = new SchedulesManager();

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

bot.catch((err) => {
	if (err.message.includes('message is not modified')) return;
	console.error(err);
});

bot.command('start', (ctx) => {
	const citiesToPick = Object.keys(manager.getCities());

	const keyboard = [];
	for (let city of citiesToPick) {
		keyboard.push([Markup.button.callback(CITY_NAMES[city], 'schedule:city|' + city)]);
	}

	ctx.sendMessage(`Виберіть місто:`, {
		...Markup.inlineKeyboard(keyboard),
	});
});
bot.action(/^schedule:city\|(.+)$/, (ctx) => {
	const city = manager.getCity(ctx.match[1]);
	const groups = city.getGroups();

	const keyboard = [];
	for (let group of groups) {
		keyboard.push([Markup.button.callback(group, `schedule:display|${city.city},${group}`)]);
	}

	ctx.editMessageText(`Виберіть групу:`, {
		...Markup.inlineKeyboard(keyboard),
	});
});
bot.action(/^schedule:display\|(.+)\,(.+)$/, (ctx) => {
	const city = manager.getCity(ctx.match[1]);
	const group = ctx.match[2];
	const todaySchedule = city.getTodaySchedule();
	const tomorrowSchedule = city.getTomorrowSchedule();

	const todayRow = [];
	const tomorrowRow = [];

	todaySchedule[group].forEach((state, index) => {
		todayRow.push(POWER_STATES_ICONS[state]);
		if (index === 11) todayRow.push('\n');
		if (index % 4 === 3 && index % 12 !== 11) todayRow.push('|');
	});
	tomorrowSchedule[group].forEach((state, index) => {
		tomorrowRow.push(POWER_STATES_ICONS[state]);
		if (index === 11) tomorrowRow.push('\n');
		if (index % 4 === 3 && index % 12 !== 11) tomorrowRow.push('|');
	});

	const text = [
		`${CITY_NAMES[city.city]} (група ${group})`,
        `Останнє оновлення: ${DateTime.fromMillis(city.lastUpdate).setZone('Europe/Kyiv').toFormat('HH:mm:ss')}`,
		' ',
		'Сьогодні',
		`<code>${todayRow.join('')}</code>`,
		' ',
		'Завтра',
		`<code>${tomorrowRow.join('')}</code>`,
	].join('\n');

    ctx.answerCbQuery("Оновлено");

	ctx.editMessageText(text, {
		parse_mode: 'HTML',
		...Markup.inlineKeyboard([[Markup.button.callback('Оновити', `schedule:display|${city.city},${group}`)]]),
	});
});

manager.actualize(true);
bot.launch();

cron.schedule(
	'*/15 * * * *',
	() => {
		manager.actualize();
	},
	{
		timezone: 'Europe/Kyiv',
	}
);

process.on('SIGINT', () => {
	bot.stop("SIGINT");
    process.exit(0);
});
process.on('SIGTERM', () => {
	bot.stop("SIGTERM");
    process.exit(0);
});


process.on('uncaughtException', (err) => {
	if (err.message.includes('message is not modified')) return;
	console.error(err);
});

process.on('unhandledRejection', (err) => {
	if (err.message.includes('message is not modified')) return;
	console.error(err);
});
