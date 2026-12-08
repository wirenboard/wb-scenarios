/**
 * @file scenario-init-thermostat.js - ES5 module for wb-rules v2.34
 * @description Script for init scenarios of the SCENARIO_TYPE_STR type
 *     This script:
 *     - Loads all scenario configurations of the specific type from a file
 *     - Initializes them according to the settings specified in each scenario
 *
 * @author Vitalii Gaponov <vitalii.gaponov@wirenboard.com>
 */

var scHelpers = require('scenarios-general-helpers.mod');
var CustomTypeSc = require('thermostat.mod').ThermostatScenario;
var Logger = require('logger.mod').Logger;

/**
 * Scenario initialization configuration parameters
 * @typedef {Object} ScenarioConfig
 */
var CFG = {
  reqVerGeneralCfg: 1, // Required version of common config structure
  reqVerScenario: 4, // Required version of this scenario type config
  configPath: '/etc/wb-scenarios.conf', // TODO(Valerii): Need refactor into a constant
  scenarioTypeStr: 'thermostat',
};

var log = new Logger('WBSC-' + CFG.scenarioTypeStr + '-init');

/**
 * Converts a circuit block of the scenario config into the module format
 * @param {Object} [scenarioCircuitCfg] - The "heating" or "cooling" block of
 *   the scenario config
 * @returns {Object} Circuit configuration of the module
 */
function toCircuitCfg(scenarioCircuitCfg) {
  var block = scenarioCircuitCfg || {};
  return {
    actuators: block.actuators,
    controlMode: block.controlMode,
    hysteresis: block.hysteresis,
    pidSettings: block.pidSettings,
    targetTempOffset: block.targetTemperatureOffset,
  };
}

/**
 * Initializes a scenario using the specified settings
 * @param {Object} scenarioCfg - The scenario object containing the settings
 * @returns {void}
 */
function initializeScenario(scenarioCfg) {
  log.debug('Processing scenario config: "{}"', JSON.stringify(scenarioCfg));

  var scenario = new CustomTypeSc();
  var cfg = {
    idPrefix: scenarioCfg.idPrefix,
    targetTemp: scenarioCfg.targetTemperature,
    tempLimitsMin: scenarioCfg.temperatureLimits.min,
    tempLimitsMax: scenarioCfg.temperatureLimits.max,
    targetTempStep: scenarioCfg.targetTemperatureStep,
    tempSensor: scenarioCfg.temperatureSensor,
  };
  if (scenarioCfg.isHeatingEnabled) {
    cfg.heating = toCircuitCfg(scenarioCfg.heating);
  }
  if (scenarioCfg.isCoolingEnabled) {
    cfg.cooling = toCircuitCfg(scenarioCfg.cooling);
  }

  try {
    // Returns true if VD created successfully; full initialization continue asynchronously
    var isBasicVdCreated = scenario.init(scenarioCfg.name, cfg);
    if (isBasicVdCreated !== true) {
      log.error(
        'Virtual device creation failed for scenario name: "{}" with idPrefix: "{}"',
        scenarioCfg.name,
        scenario.idPrefix
      );
      return;
    }

    log.debug(
      'VD created successfully, init continue asynchronously for scenario name: "{}" with idPrefix: "{}"',
      scenarioCfg.name,
      scenario.idPrefix
    );

    var scenarioStorage = scHelpers.getGlobalScenarioStore(
      CFG.scenarioTypeStr
    );
    scenarioStorage[scenario.idPrefix] = scenario;
    log.debug('Stored in global registry with ID: {}', scenario.idPrefix);
  } catch (error) {
    log.error(
      'Exception during scenario initialization: "{}" for scenario: "{}"',
      error.message || error,
      scenarioCfg.name
    );
  }
}

function setup() {
  log.debug('Start initialisation "{}" type scenarios', CFG.scenarioTypeStr);
  var listAllScenarios = scHelpers.readAndValidateScenariosConfig(
    CFG.configPath,
    CFG.reqVerGeneralCfg
  );
  if (!listAllScenarios) return;

  var matchedScenarios = scHelpers.findAllScenariosWithType(
    listAllScenarios,
    CFG.scenarioTypeStr,
    CFG.reqVerScenario
  );
  if (matchedScenarios.length === 0) {
    log.debug(
      'No correct and active scenarios of type "{}" found',
      CFG.scenarioTypeStr
    );
    return;
  }

  log.debug('Number of matched scenarios: {}', matchedScenarios.length);
  for (var i = 0; i < matchedScenarios.length; i++) {
    initializeScenario(matchedScenarios[i]);
  }

  log.debug(
    'Initialization of "{}" type scenarios completed',
    CFG.scenarioTypeStr
  );
}

exports.setup = setup;
