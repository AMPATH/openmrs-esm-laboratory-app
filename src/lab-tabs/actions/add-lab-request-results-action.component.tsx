import React from 'react';
import { Button } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { AddIcon, launchWorkspace2, restBaseUrl, useConfig } from '@openmrs/esm-framework';
import { type Order } from '@openmrs/esm-framework';
import styles from './actions.scss';
import { type Config } from '../../config-schema';
import { mutate } from 'swr';
import { HIV_TEST_SET_CONCEPT_UUID } from '../../lab-results/hiv-lab-results.utils';

interface AddLabRequestResultsActionProps {
  order: Order;
}

const AddLabRequestResultsAction: React.FC<AddLabRequestResultsActionProps> = ({ order }) => {
  const { t } = useTranslation();
  const { laboratoryOrderTypeUuid } = useConfig<Config>();

  function invalidateLabOrders() {
    mutate(
      (key) => typeof key === 'string' && key.startsWith(`${restBaseUrl}/order?orderTypes=${laboratoryOrderTypeUuid}`),
    );
  }

  const launchTestResultsWorkspace = () => {
    launchWorkspace2(
      order.concept.uuid === HIV_TEST_SET_CONCEPT_UUID
        ? 'lab-app-hiv-results-form-workspace'
        : 'lab-app-test-results-form-workspace',
      {
        patient: order.patient,
        order,
        invalidateLabOrders,
        labOrderWorkspaceName: 'lab-app-test-results-add-lab-order-workspace',
      },
      {
        patient: order.patient,
        patientUuid: order.patient.uuid,
        encounterUuid: order.encounter?.uuid ?? '',
        visitContext: order.encounter?.visit ?? null,
      },
    );
  };

  return (
    <Button
      className={styles.actionButton}
      kind="primary"
      renderIcon={() => <AddIcon className={styles.actionButtonIcon} />}
      iconDescription={t('addLabResult', 'Add lab results')}
      onClick={launchTestResultsWorkspace}
      size="sm"
    >
      {t('addLabResult', 'Add lab results')}
    </Button>
  );
};

export default AddLabRequestResultsAction;
