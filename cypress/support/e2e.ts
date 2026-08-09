import * as installLogsCollector from 'cypress-terminal-report/src/installLogsCollector';
import './assertions';
import './commands';

installLogsCollector();

// Cypress can occasionally try to message its primary-origin iframe after the iframe has already been removed.
// Ignore only that internal runner error; all application exceptions must still fail the test that triggered them.
Cypress.on('uncaught:exception', err => {
    if (err.message === 'Cannot read properties of null (reading \'postMessage\')' &&
        err.stack?.includes('PrimaryOriginCommunicator')) {
        return false;
    }
});
