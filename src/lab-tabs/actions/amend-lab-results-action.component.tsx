import React from 'react';
import { Button } from '@carbon/react';
import { showModal, type Order } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { HIV_TEST_SET_CONCEPT_UUID } from '../../lab-results/hiv-lab-results.utils';
import styles from './actions.scss';

interface AmendLabResultsActionMenuProps {
  order: Order;
  orders?: Order[];
}

const AmendLabResultsAction: React.FC<AmendLabResultsActionMenuProps> = ({ order, orders }) => {
  const { t } = useTranslation();
  const unsupportedStatuses = ['DECLINED', 'IN_PROGRESS', 'NEW'];

  const handleLaunchModal = () => {
    const editableOrders = orders
      ? orders.filter((order) => ['COMPLETED', 'ON_HOLD'].includes(order.fulfillerStatus))
      : [order].filter((order) => ['COMPLETED', 'ON_HOLD'].includes(order.fulfillerStatus));

    const dispose = showModal('edit-lab-results-modal', {
      closeModal: () => dispose(),
      patient: editableOrders[0]?.patient,
      orders: editableOrders.map((o) => ({ ...o, fulfillerStatus: 'COMPLETED' })),
      workspaceName:
        order.concept.uuid === HIV_TEST_SET_CONCEPT_UUID
          ? 'lab-app-hiv-results-form-workspace'
          : 'lab-app-test-results-form-workspace',
    });
  };

  return (
    <Button
      className={styles.actionButton}
      disabled={unsupportedStatuses.includes(order.fulfillerStatus)}
      size="sm"
      kind="danger"
      onClick={handleLaunchModal}
    >
      {t('amendLabResults', 'Amend lab results')}
    </Button>
  );
};

export default AmendLabResultsAction;
