import React, { useMemo, useRef, useState } from 'react';
import {
  Accordion,
  AccordionItem,
  Button,
  Checkbox,
  InlineNotification,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from '@carbon/react';
import {
  ExtensionSlot,
  formatDate,
  showNotification,
  showSnackbar,
  useAbortController,
  useConfig,
  type Order,
  showModal,
} from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import {
  createOrResumeHivRetest,
  updateObservationAndOrder,
  useCompletedLabResultsArray,
  useInvalidateLabOrders,
  usePatientOrders,
} from '../../laboratory.resource';
import { type Config } from '../../config-schema';
import type { Observation } from '../../types';
import { canOfferHivRetest, getAutoRetestMarkers, isAutoRetest } from './auto-retest.utils';
import styles from './approval-lab-results-modal.scss';

interface ApproveLabResultsModal {
  closeModal: () => void;
  order: Order;
}

const ApproveLabResultsModal: React.FC<ApproveLabResultsModal> = ({ order, closeModal }) => {
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const abortController = useAbortController();
  const {
    enableHivAutoRetest,
    hivAutoRetestConceptUuids,
    hivPositiveAnswerUuid,
    hivInconclusiveAnswerUuid,
    laboratoryOrderTypeUuid,
    hivTestSetConceptUuid,
    hivTestGroupConceptUuid,
    hivTest1ResultConceptUuid,
    hivTest2ResultConceptUuid,
    hivTest3ResultConceptUuid,
    hivTest3AlternateResultConceptUuid,
  } = useConfig<Config>();
  const invalidateLabOrders = useInvalidateLabOrders();
  const { patientOrders, isLoading: isLoadingPatientOrders } = usePatientOrders(order);
  const { completeLabResults, encounterObservations, isLoading } = useCompletedLabResultsArray(order);
  const [approved, setApproved] = useState(false);
  const [enrollmentWithinFacility, setEnrollmentWithinFacility] = useState(false);
  const [retestError, setRetestError] = useState<string | null>(null);
  const submissionLock = useRef(false);

  const otherHivOrders = useMemo(() => {
    const resultsByOrder = new Map<string, { order: Observation['order']; results: Array<Observation> }>();

    encounterObservations.forEach((observation) => {
      const orderUuid = observation.order?.uuid;
      if (
        !orderUuid ||
        orderUuid === order.uuid ||
        !hivAutoRetestConceptUuids.includes(observation.concept?.uuid ?? '')
      ) {
        return;
      }

      const entry = resultsByOrder.get(orderUuid) ?? { order: observation.order, results: [] };
      entry.results.push(observation);
      resultsByOrder.set(orderUuid, entry);
    });

    return [...resultsByOrder.values()].sort((a, b) => {
      const dateA = a.results[0]?.obsDatetime ? Date.parse(a.results[0].obsDatetime) : Number.MAX_SAFE_INTEGER;
      const dateB = b.results[0]?.obsDatetime ? Date.parse(b.results[0].obsDatetime) : Number.MAX_SAFE_INTEGER;
      return dateA - dateB;
    });
  }, [encounterObservations, hivAutoRetestConceptUuids, order.uuid]);

  const canOfferRetest = useMemo(
    () =>
      canOfferHivRetest(order, completeLabResults, {
        enableHivAutoRetest,
        hivAutoRetestConceptUuids,
        hivPositiveAnswerUuid,
        hivInconclusiveAnswerUuid,
        hivTestSetConceptUuid,
        hivTestGroupConceptUuid,
        hivTest1ResultConceptUuid,
        hivTest2ResultConceptUuid,
        hivTest3ResultConceptUuid,
        hivTest3AlternateResultConceptUuid,
      }),
    [
      completeLabResults,
      enableHivAutoRetest,
      hivAutoRetestConceptUuids,
      hivPositiveAnswerUuid,
      hivInconclusiveAnswerUuid,
      order,
      hivTestSetConceptUuid,
      hivTestGroupConceptUuid,
      hivTest1ResultConceptUuid,
      hivTest2ResultConceptUuid,
      hivTest3ResultConceptUuid,
      hivTest3AlternateResultConceptUuid,
    ],
  );
  const canDisplayRetestControl =
    enableHivAutoRetest &&
    hivAutoRetestConceptUuids.includes(order.concept?.uuid ?? '') &&
    !isAutoRetest(order) &&
    canOfferRetest;

  const createRetest = async () => {
    if (!canOfferRetest) return false;

    const visitOrders = patientOrders ?? [];
    const markers = getAutoRetestMarkers(order.uuid);
    const existingRetest = visitOrders.find((candidate) =>
      markers.some((marker) => candidate.commentToFulfiller?.includes(marker)),
    );
    if (existingRetest) {
      await createOrResumeHivRetest(order, visitOrders, laboratoryOrderTypeUuid, abortController);
      invalidateLabOrders();
      return true;
    }

    await createOrResumeHivRetest(order, visitOrders, laboratoryOrderTypeUuid, abortController);
    invalidateLabOrders();
    return true;
  };

  const handleApproval = async (orderRetest = false) => {
    if (submissionLock.current) return;
    if (orderRetest && !canOfferRetest) {
      showNotification({
        title: t('hivRetestNotEligible', 'Retest not available'),
        kind: 'error',
        critical: false,
        description: t(
          'hivRetestRequiresThreePositiveResults',
          'A re-order requires positive results for Test One, Test Two, and Test Three.',
        ),
      });
      return;
    }
    if (isLoading || completeLabResults.length === 0) {
      showNotification({
        title: t('cannotApproveResults', 'Cannot approve results'),
        kind: 'error',
        critical: true,
        description: t('noSavedResultsToApprove', 'No saved lab results are available to approve.'),
      });
      return;
    }

    submissionLock.current = true;
    setIsSubmitting(true);
    try {
      if (!approved) {
        const observationStatus = orderRetest ? 'PRELIMINARY' : 'FINAL';
        await updateObservationAndOrder(order, observationStatus, 'COMPLETED', abortController, completeLabResults);
        setApproved(true);
      }

      if (orderRetest) {
        try {
          const created = await createRetest();
          if (created) {
            showSnackbar({
              isLowContrast: true,
              title: t('hivRetestCreated', 'HIV retest created'),
              kind: 'success',
              subtitle: t('hivRetestCreatedMessage', 'A new retest order was created and placed in progress.'),
            });
          }
          setRetestError(null);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          setRetestError(message);
          invalidateLabOrders();
          showNotification({
            title: t('hivRetestFailed', 'Results approved, but retest creation failed'),
            kind: 'error',
            critical: true,
            description: message,
          });
          return;
        }
      }

      invalidateLabOrders();
      closeModal();
      showSnackbar({
        isLowContrast: true,
        title: t('resultsApproved', 'Results Approved'),
        kind: 'success',
        subtitle: orderRetest
          ? t(
              'labResultsApprovedWithRetest',
              'The order is complete, results remain preliminary, and a retest was ordered.',
            )
          : t('labResultsApprovedSuccessfully', 'Lab results have been successfully approved and finalized'),
      });
    } catch (error) {
      showNotification({
        title: t('errorApprovingResults', 'Error approving results'),
        kind: 'error',
        critical: true,
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  };

  const handleRetryRetest = async () => {
    if (submissionLock.current) return;
    submissionLock.current = true;
    setIsSubmitting(true);
    try {
      const created = await createRetest();
      setRetestError(null);
      closeModal();
      showSnackbar({
        isLowContrast: true,
        title: t(created ? 'hivRetestCreated' : 'resultsApproved', created ? 'HIV retest created' : 'Results Approved'),
        kind: 'success',
        subtitle: t(
          created ? 'hivRetestCreatedMessage' : 'labResultsApprovedSuccessfully',
          created
            ? 'A new retest order was created and placed in progress.'
            : 'Lab results have been successfully approved and finalized',
        ),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setRetestError(message);
      showNotification({
        title: t('hivRetestFailed', 'Results approved, but retest creation failed'),
        kind: 'error',
        critical: true,
        description: message,
      });
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  };

  const handleReject = () => {
    closeModal();
    setTimeout(() => {
      const dispose = showModal('reject-lab-request-modal', {
        closeModal: () => dispose(),
        order,
      });
    }, 0);
  };

  return (
    <div className={styles.modalContainer}>
      <ModalHeader closeModal={closeModal} title={t('approveLabResults', 'Approve Lab Results')} />
      <ModalBody className={styles.modalBody}>
        {/* Temporarily hidden at the user's request; retest eligibility and action remain unchanged.
        {canOfferRetest && (
          <InlineNotification
            kind="info"
            lowContrast
            hideCloseButton
            title={t(
              'hivRetestAvailableNotice',
              'This result is eligible for another retest. Choose “Approve and order retest” to continue.',
            )}
          />
        )}
        */}
        {canDisplayRetestControl && (
          <Checkbox
            id="enrollment-within-facility"
            labelText={t('enrollmentWithinFacility', 'Enrollment within facility')}
            checked={enrollmentWithinFacility}
            onChange={(_, { checked }) => setEnrollmentWithinFacility(checked)}
            disabled={approved || isSubmitting}
          />
        )}
        {enrollmentWithinFacility && canDisplayRetestControl && !canOfferRetest && (
          <InlineNotification
            kind="info"
            lowContrast
            hideCloseButton
            title={t(
              'hivRetestRequiresThreePositiveResults',
              'A re-order requires positive results for all three tests.',
            )}
          />
        )}
        <section
          className={styles.previousResults}
          aria-label={t('previousResultsInVisit', 'Previous results in this visit')}
        >
          <h4>{t('previousResultsInVisit', 'Previous results in this visit')}</h4>
          {!otherHivOrders.length && (
            <p>{t('noOtherHivResultsInVisit', 'No previous HIV results are available in the current visit.')}</p>
          )}
          {otherHivOrders.length > 0 && (
            <Accordion>
              {otherHivOrders.map(({ order: hivOrder, results }, index) => {
                const previousOrder: Order = {
                  ...order,
                  uuid: hivOrder.uuid,
                  concept: {
                    ...order.concept,
                    uuid: results[0]?.concept.uuid ?? order.concept.uuid,
                  },
                  dateActivated: results[0]?.obsDatetime ?? order.dateActivated,
                };

                return (
                  <AccordionItem
                    key={hivOrder.uuid}
                    open={index === otherHivOrders.length - 1}
                    title={`${t('hivResultOrderLabel', 'Order {{number}}', { number: index + 1 })}${
                      results[0]?.obsDatetime ? ` — ${formatObservationDateTime(results[0].obsDatetime)}` : ''
                    }`}
                  >
                    <div className={styles.previousOrderResults}>
                      <ExtensionSlot state={{ order: previousOrder }} name="completed-lab-order-results-slot-1" />
                    </div>
                  </AccordionItem>
                );
              })}
            </Accordion>
          )}
        </section>
        {retestError && approved && (
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title={t('hivRetestRetryPrompt', 'The result is approved, but the retest is not yet available.')}
            subtitle={retestError}
          />
        )}
        <div className={styles.resultsContainer}>
          <ExtensionSlot state={{ order: order }} name="completed-lab-order-results-slot-1" />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button kind="danger" onClick={handleReject}>
          {t('rejectLabResults', 'Reject lab results')}
        </Button>
        {retestError && approved && (
          <Button kind="secondary" onClick={handleRetryRetest} disabled={isSubmitting}>
            {t('retryHivRetest', 'Retry retest creation')}
          </Button>
        )}
        {enrollmentWithinFacility && canDisplayRetestControl && canOfferRetest && !approved ? (
          <Button
            kind="secondary"
            onClick={() => handleApproval(true)}
            disabled={isSubmitting || isLoading || isLoadingPatientOrders || completeLabResults.length === 0}
          >
            {t('approveAndOrderRetest', 'Approve and Re-order test')}
          </Button>
        ) : (
          <Button
            type="submit"
            onClick={() => handleApproval(false)}
            disabled={
              isSubmitting || isLoading || isLoadingPatientOrders || completeLabResults.length === 0 || approved
            }
          >
            {t('approveResults', 'Approve Results')}
          </Button>
        )}
      </ModalFooter>
    </div>
  );
};

function formatObservationDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${formatDate(date)} ${time}`;
}

export default ApproveLabResultsModal;
