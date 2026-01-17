/**
 * @enum {string}
 */
const POWER_STATES = {
	ON: 'ON',
	OFF: 'OFF',
	MAYBE: 'MAYBE',
	ON_OFF: 'ON_OFF',
	OFF_ON: 'OFF_ON',
	ON_MAYBE: 'ON_MAYBE',
	MAYBE_ON: 'MAYBE_ON',
	OFF_MAYBE: 'OFF_MAYBE',
	MAYBE_OFF: 'MAYBE_OFF',
};

// TODO: appropriate icons
/**
 * @type {Record<POWER_STATES, string>}
 */

const POWER_STATES_ICONS = {
	[POWER_STATES.ON]: '🌕',
	[POWER_STATES.OFF]: '🌑',
	[POWER_STATES.MAYBE]: '🌙',
	[POWER_STATES.ON_OFF]: '🌗',
	[POWER_STATES.OFF_ON]: '🌓',
	[POWER_STATES.ON_MAYBE]: '>',
	[POWER_STATES.MAYBE_ON]: '{',
	[POWER_STATES.OFF_MAYBE]: '<',
	[POWER_STATES.MAYBE_OFF]: '}',
};

module.exports = {
	POWER_STATES,
	POWER_STATES_ICONS,
};
