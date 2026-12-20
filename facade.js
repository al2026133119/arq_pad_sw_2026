'use strict';

const { Repository, ConfigurationManager, ExecutionManager, Evaluator } = require('./componentes');
const { ValidationAnalyticsEngine } = require('./analytics');


// ===== Facade =====

class ActivityProviderFacade {
  constructor({ configurationManager, executionManager, analyticsEngine }) {
    this._configuration = configurationManager;
    this._execution = executionManager;
    this._analytics = analyticsEngine;
  }

  getConfigurationPage() { return this._configuration.getConfigPage(); }
  getConfigurationParameters() { return this._configuration.getJsonParams(); }
  deployActivity(activityID, baseUrl) { return this._execution.deploy(activityID, baseUrl); }
  getAvailableAnalytics() { return this._analytics.listAnalytics(); }
  getActivityAnalytics(activityID, baseUrl) { return this._analytics.getAnalytics(activityID, baseUrl); }
  getStudentReport(activityID, stdID) { return this._analytics.getReportHtml(activityID, stdID); }
}

function criarFacade() {
  const repository = new Repository();
  const evaluator = new Evaluator(repository);
  return new ActivityProviderFacade({
    configurationManager: new ConfigurationManager(repository),
    executionManager: new ExecutionManager(repository),
    analyticsEngine: new ValidationAnalyticsEngine({ repository, evaluator }),
  });
}

module.exports = { ActivityProviderFacade, criarFacade };
