// src/services/disciplineStore.js

let disciplines = [];

module.exports = {
  set(list) {
    disciplines = list;
  },

  getAll() {
    return disciplines;
  },

  getByIndex(index) {
    return disciplines.find(d => d.index === index);
  },

  clear() {
    disciplines = [];
  }
};
