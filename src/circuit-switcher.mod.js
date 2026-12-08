/**
 * @file circuit-switcher.mod.js - ES5 module for wb-rules v2.34
 * @description Picks the active circuit of a scenario with heating and
 *     cooling circuits. One circuit regulates at a time
 *
 * @author Valerii Trofimov <valeriy.trofimov@wirenboard.com>
 */

/**
 * @typedef {Object} SwitchedRegulator
 * @property {function(): void} start - Starts regulation
 * @property {function(): void} stop - Stops regulation and turns the circuit off
 * @property {function(): void} update - Re-evaluates the circuit for the
 *   current temperature and setpoint
 */

/**
 * Circuit as the switcher uses it
 * @typedef {Object} SwitchedCircuit
 * @property {string} name - Circuit name
 * @property {function(): number} getTemperature - Current temperature
 * @property {function(): number} getSetpoint - Setpoint of the circuit
 * @property {SwitchedRegulator} regulator - Regulator of the circuit
 */

/**
 * Switches the heating and cooling circuits of one scenario
 *
 * Heating works below its setpoint and cooling above its setpoint. Between
 * the setpoints the active circuit keeps working. A selected circuit works
 * alone at any temperature
 *
 * @param {{heating: SwitchedCircuit, cooling: SwitchedCircuit}} circuits -
 *   Enabled circuits by name, a disabled circuit is absent
 * @param {Object} log - Logger of the scenario
 * @constructor
 */
function CircuitSwitcher(circuits, log) {
  this.circuits = circuits;
  this.log = log;
  this.isStarted = false; // The scenario is on, start() was called last
  this.activeCircuit = null; // Circuit that regulates now, the other one is off
  this.selectedName = null; // Circuit that works alone, null to pick by temperature
}

/**
 * Selects the circuit that works alone
 * @param {string|null} circuitName - Circuit name, null to pick the circuit
 *   by the temperature
 */
CircuitSwitcher.prototype.select = function select(circuitName) {
  this.selectedName = circuitName;
};

/**
 * Picks the circuit that regulates at the current temperature
 * @returns {SwitchedCircuit|null} Circuit to regulate, null while none is
 *   needed yet
 * @private
 */
CircuitSwitcher.prototype._pickCircuit = function pickCircuit() {
  var heating = this.circuits.heating;
  var cooling = this.circuits.cooling;
  if (!heating || !cooling) {
    return heating || cooling;
  }
  if (this.selectedName) {
    return this.circuits[this.selectedName];
  }

  var curTemp = heating.getTemperature();
  if (curTemp < heating.getSetpoint()) {
    return heating;
  }
  if (curTemp > cooling.getSetpoint()) {
    return cooling;
  }
  return this.activeCircuit;
};

/**
 * Turns the inactive circuit off and starts the circuit picked for the
 * current temperature
 */
CircuitSwitcher.prototype.start = function start() {
  this.isStarted = true;
  var self = this;
  var activeCircuit = this._pickCircuit();
  this.activeCircuit = activeCircuit;
  Object.keys(this.circuits).forEach(function stopInactiveCircuit(name) {
    var circuit = self.circuits[name];
    if (circuit !== activeCircuit) {
      circuit.regulator.stop();
    }
  });
  if (activeCircuit) {
    activeCircuit.regulator.start();
  }
};

/**
 * Turns all circuits off until the next start()
 */
CircuitSwitcher.prototype.stop = function stop() {
  var self = this;
  this.isStarted = false;
  this.activeCircuit = null;
  Object.keys(this.circuits).forEach(function stopCircuit(name) {
    self.circuits[name].regulator.stop();
  });
};

/**
 * Switches to the circuit picked for the current temperature, otherwise
 * updates the active one
 */
CircuitSwitcher.prototype.updateActiveCircuit =
  function updateActiveCircuit() {
    var activeCircuit = this.activeCircuit;
    var nextCircuit = this._pickCircuit();
    if (nextCircuit === activeCircuit) {
      if (activeCircuit) {
        activeCircuit.regulator.update();
      }
      return;
    }

    this.log.debug(
      'Active circuit changed from "{}" to "{}"',
      activeCircuit ? activeCircuit.name : 'none',
      nextCircuit.name
    );
    if (activeCircuit) {
      activeCircuit.regulator.stop();
    }
    this.activeCircuit = nextCircuit;
    nextCircuit.regulator.start();
  };

exports.CircuitSwitcher = CircuitSwitcher;
