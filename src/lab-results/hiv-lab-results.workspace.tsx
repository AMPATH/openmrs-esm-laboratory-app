import React, { useEffect, useMemo, useState } from 'react';
import { Button, Form, InlineLoading, InlineNotification, Select, SelectItem, TextInput } from '@carbon/react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSWRConfig } from 'swr';
import {
  restBaseUrl,
  showSnackbar,
  useAbortController,
  useLayoutType,
  Workspace2,
  openmrsFetch,
  type Order,
  type Workspace2DefinitionProps,
} from '@openmrs/esm-framework';
import { useCompletedLabResultsArray, useInvalidateLabOrders, useOrderConceptsByUuids } from '../laboratory.resource';
import type { LabOrderConcept, Observation } from '../types';
import {
  HIV_RESULT_CONCEPT_UUIDS,
  HIV_TEST_KIT_BRAND_UUIDS,
  HIV_TEST_CONCEPT_UUIDS,
  calculateHivFinalResult,
  createHivLabResultObservation,
  getRepeatTestKitBrandUuids,
  type HivLabResultFormValues,
} from './hiv-lab-results.utils';
import { isAutoRetest } from '../lab-tabs/modals/auto-retest.utils';
import styles from './lab-results-form.scss';

interface HivLabResultsFormWorkspaceProps {
  order: Order;
}

function findConcept(concept: LabOrderConcept | undefined, conceptUuid: string): LabOrderConcept | undefined {
  if (!concept) return undefined;
  if (concept.uuid === conceptUuid) return concept;
  for (const member of concept.setMembers ?? []) {
    const match = findConcept(member, conceptUuid);
    if (match) return match;
  }
  return undefined;
}

function findTestGroupContainer(observations: Array<Observation>, resultConceptUuid: string): Observation | undefined {
  for (const observation of observations) {
    if (observation.groupMembers?.some((member) => member.concept?.uuid === resultConceptUuid)) {
      return observation;
    }
    const nested = observation.groupMembers
      ? findTestGroupContainer(observation.groupMembers, resultConceptUuid)
      : undefined;
    if (nested) return nested;
  }
  return undefined;
}

function getObservationValue(observation: Observation | undefined): string | undefined {
  if (!observation?.value) return undefined;
  if (typeof observation.value === 'object' && 'uuid' in observation.value) {
    return observation.value.uuid;
  }
  return typeof observation.value === 'string' ? observation.value : undefined;
}

const HivLabResultsWorkspace: React.FC<Workspace2DefinitionProps<HivLabResultsFormWorkspaceProps, object, object>> = ({
  workspaceProps,
  closeWorkspace,
}) => {
  const order = workspaceProps?.order as Order;
  const { t } = useTranslation();
  const isTablet = useLayoutType() === 'tablet';
  const size = isTablet ? 'lg' : 'sm';
  const abortController = useAbortController();
  const invalidateLabOrders = useInvalidateLabOrders();
  const { mutate } = useSWRConfig();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { completeLabResults, isLoading: isLoadingResults, mutate: mutateResults } = useCompletedLabResultsArray(order);
  const { concepts, isLoading: isLoadingConcepts } = useOrderConceptsByUuids([order.concept.uuid]);
  const concept = concepts[0];

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isDirty },
  } = useForm<HivLabResultFormValues>({
    defaultValues: {},
  });

  const test1Result = useWatch({ control, name: 'test1Result' });
  const test1Brand = useWatch({ control, name: 'test1Brand' });
  const test2Result = useWatch({ control, name: 'test2Result' });
  const isRetest = isAutoRetest(order);

  useEffect(() => {
    if (!concept || !completeLabResults.length) return;

    const fillTest = (resultConceptUuid: string, prefix: 'test1' | 'test2' | 'test3') => {
      const container = findTestGroupContainer(completeLabResults, resultConceptUuid);
      if (!container?.groupMembers) return;

      const members = container.groupMembers;
      const brand = members.find((member) => member.concept?.uuid === HIV_TEST_CONCEPT_UUIDS.brand);
      const lotNumber = members.find((member) => member.concept?.uuid === HIV_TEST_CONCEPT_UUIDS.lotNumber);
      const expiryDate = members.find((member) => member.concept?.uuid === HIV_TEST_CONCEPT_UUIDS.expiryDate);
      const result = members.find((member) => member.concept?.uuid === resultConceptUuid);

      setValue(`${prefix}Brand`, getObservationValue(brand));
      setValue(`${prefix}LotNumber`, getObservationValue(lotNumber));
      setValue(`${prefix}ExpiryDate`, getObservationValue(expiryDate));
      setValue(`${prefix}Result`, getObservationValue(result));
    };

    fillTest(HIV_TEST_CONCEPT_UUIDS.test1, 'test1');
    fillTest(HIV_TEST_CONCEPT_UUIDS.test2, 'test2');
    fillTest(HIV_TEST_CONCEPT_UUIDS.test3, 'test3');
  }, [completeLabResults, concept, setValue]);

  const brandConcept = findConcept(concept, HIV_TEST_CONCEPT_UUIDS.brand);
  const test1Concept = findConcept(concept, HIV_TEST_CONCEPT_UUIDS.test1);
  const test2Concept = findConcept(concept, HIV_TEST_CONCEPT_UUIDS.test2);
  const test3Concept = findConcept(concept, HIV_TEST_CONCEPT_UUIDS.test3);

  const hivValues = useWatch({ control });
  const finalResult = calculateHivFinalResult(hivValues, isRetest);
  const finalResultLabel =
    finalResult === HIV_RESULT_CONCEPT_UUIDS.positive
      ? t('positive', 'Positive')
      : finalResult === HIV_RESULT_CONCEPT_UUIDS.negative
      ? t('negative', 'Negative')
      : finalResult === HIV_RESULT_CONCEPT_UUIDS.inconclusive
      ? t('inconclusive', 'Inconclusive')
      : '';

  const showTest2 = test1Result === HIV_RESULT_CONCEPT_UUIDS.positive;
  const showTest3 = showTest2 && Boolean(test2Result);
  const finalResultGuidance =
    !isRetest && test1Result === HIV_RESULT_CONCEPT_UUIDS.positive
      ? test2Result === HIV_RESULT_CONCEPT_UUIDS.negative && hivValues.test3Result === HIV_RESULT_CONCEPT_UUIDS.positive
        ? t('hivFirstTesterInconclusiveRetest', 'Retest after 14 days.')
        : test2Result === HIV_RESULT_CONCEPT_UUIDS.positive &&
          hivValues.test3Result === HIV_RESULT_CONCEPT_UUIDS.negative
        ? t('hivFirstTesterInconclusiveRetest', 'Retest after 14 days.')
        : test2Result === HIV_RESULT_CONCEPT_UUIDS.positive &&
          hivValues.test3Result === HIV_RESULT_CONCEPT_UUIDS.positive
        ? ''
        : ''
      : '';

  const renderBrandSelect = (
    name: 'test1Brand' | 'test2Brand' | 'test3Brand',
    label: string,
    allowedAnswerUuids: Array<string>,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Select
          id={name}
          labelText={label}
          size={size}
          value={typeof field.value === 'string' ? field.value : ''}
          onChange={(event) => {
            const nextValue = event.target.value;
            if (name === 'test1Brand' && field.value !== nextValue) {
              setValue('test3Brand', '');
            }
            field.onChange(nextValue);
          }}
        >
          <SelectItem text={t('chooseAnOption', 'Choose an option')} value="" />
          {brandConcept?.answers
            ?.filter((answer) => Boolean(answer.uuid) && allowedAnswerUuids.includes(answer.uuid as string))
            .map((answer) => (
              <SelectItem key={answer.uuid!} text={answer.display ?? ''} value={answer.uuid!} />
            ))}
        </Select>
      )}
    />
  );

  const renderResultSelect = (
    name: 'test1Result' | 'test2Result' | 'test3Result',
    label: string,
    resultConcept: LabOrderConcept | undefined,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Select
          id={name}
          labelText={label}
          size={size}
          value={typeof field.value === 'string' ? field.value : ''}
          onChange={(event) => {
            const nextValue = event.target.value;
            if (name === 'test1Result' && nextValue !== HIV_RESULT_CONCEPT_UUIDS.positive) {
              setValue('test2Brand', '');
              setValue('test2LotNumber', '');
              setValue('test2ExpiryDate', '');
              setValue('test2Result', '');
              setValue('test3Brand', '');
              setValue('test3LotNumber', '');
              setValue('test3ExpiryDate', '');
              setValue('test3Result', '');
            } else if (name === 'test2Result' && field.value !== nextValue) {
              setValue('test3Brand', '');
              setValue('test3LotNumber', '');
              setValue('test3ExpiryDate', '');
              setValue('test3Result', '');
            }
            field.onChange(nextValue);
          }}
        >
          <SelectItem text={t('chooseAnOption', 'Choose an option')} value="" />
          {resultConcept?.answers
            ?.filter((answer) => Boolean(answer.uuid))
            .map((answer) => (
              <SelectItem key={answer.uuid!} text={answer.display ?? ''} value={answer.uuid!} />
            ))}
        </Select>
      )}
    />
  );

  const renderTest = (prefix: 'test1' | 'test2' | 'test3', title: string, allowedBrands: Array<string>) => (
    <section className={styles.hivTestSection} aria-label={title}>
      <h4>{title}</h4>
      {renderBrandSelect(`${prefix}Brand`, t('hivKitName', 'Kit name'), allowedBrands)}
      <Controller
        control={control}
        name={`${prefix}LotNumber`}
        render={({ field }) => (
          <TextInput
            id={`${prefix}LotNumber`}
            labelText={t('lotNumber', 'Lot number')}
            size={size}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={(event) => field.onChange(event.target.value)}
          />
        )}
      />
      <Controller
        control={control}
        name={`${prefix}ExpiryDate`}
        render={({ field }) => (
          <TextInput
            id={`${prefix}ExpiryDate`}
            labelText={t('expiryDate', 'Expiry date')}
            type="date"
            size={size}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={(event) => field.onChange(event.target.value)}
          />
        )}
      />
      {prefix === 'test1'
        ? renderResultSelect('test1Result', t('hivTest1Results', 'HIV test 1 results'), test1Concept)
        : prefix === 'test2'
        ? renderResultSelect('test2Result', t('hivTest2Results', 'HIV test 2 results'), test2Concept)
        : renderResultSelect('test3Result', t('hivTest3Results', 'HIV test 3 results'), test3Concept)}
    </section>
  );

  const isLoading = isLoadingConcepts || isLoadingResults;
  const title = useMemo(() => t('enterHivTestResults', 'Enter HIV test results'), [t]);

  const saveResults = async (values: HivLabResultFormValues) => {
    if (!values.test1Result) {
      showSnackbar({
        title: t('noResultsEntered', 'No results entered'),
        kind: 'warning',
        subtitle: t('enterHivTest1Result', 'Enter the HIV Test 1 result before saving'),
      });
      return;
    }

    if (!concept) return;

    const obsDatetime = new Date().toISOString();
    const obs = createHivLabResultObservation(values, order, obsDatetime, isRetest);
    if (!obs) return;

    setIsSubmitting(true);
    try {
      const orderDiscontinuationPayload = {
        previousOrder: order.uuid,
        type: 'testorder',
        action: 'DISCONTINUE',
        careSetting: order.careSetting?.uuid,
        encounter: order.encounter.uuid,
        patient: order.patient.uuid,
        concept: order.concept.uuid,
        orderer: order.orderer,
      };

      await openmrsFetch(`${restBaseUrl}/encounter/${order.encounter.uuid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortController.signal,
        body: { obs: [obs], orders: [orderDiscontinuationPayload] },
      });
      await openmrsFetch(`${restBaseUrl}/order/${order.uuid}/fulfillerdetails/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortController.signal,
        body: { fulfillerStatus: 'ON_HOLD', fulfillerComment: 'Lab results submitted for review' },
      });

      await mutateResults();
      await mutate((key) => typeof key === 'string' && key.startsWith(`${restBaseUrl}/order?orderTypes=`), undefined, {
        revalidate: true,
      });
      invalidateLabOrders();
      closeWorkspace({ discardUnsavedChanges: true });
      showSnackbar({
        isLowContrast: true,
        title: t('labResultsSubmittedForReview', 'Lab results submitted for review'),
        kind: 'success',
        subtitle: t('labResultsAwaitingApproval', 'The results are saved and awaiting approval.'),
      });
    } catch (error) {
      await mutateResults();
      showSnackbar({
        title: t('errorSavingLabResults', 'Error saving lab results'),
        kind: 'error',
        subtitle: (error as Error)?.message ?? t('unknownError', 'An unexpected error occurred'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Workspace2 title={title} hasUnsavedChanges={isDirty}>
      {isLoading ? (
        <InlineLoading status="active" description={t('loadingTestDetails', 'Loading test details')} />
      ) : !concept ? (
        <div className={styles.invalidConcept}>{t('noTestData', 'No test data available')}</div>
      ) : (
        <Form className={styles.form} onSubmit={handleSubmit(saveResults)}>
          <div className={styles.fields}>
            {renderTest('test1', t('hivTestOne', 'HIV Test One'), [
              HIV_TEST_KIT_BRAND_UUIDS.trinscreen,
              HIV_TEST_KIT_BRAND_UUIDS.standardQ,
            ])}
            {showTest2 && renderTest('test2', t('hivTestTwo', 'HIV Test Two'), [HIV_TEST_KIT_BRAND_UUIDS.oneStep])}
            {showTest3 &&
              renderTest(
                'test3',
                t('hivTestThree', 'HIV Test Three'),
                test2Result === HIV_RESULT_CONCEPT_UUIDS.negative
                  ? getRepeatTestKitBrandUuids(test1Brand)
                  : [HIV_TEST_KIT_BRAND_UUIDS.firstResponse],
              )}
            {finalResultLabel && (
              <InlineNotification
                kind="info"
                lowContrast
                hideCloseButton
                title={t('hivFinalResult', 'Final result')}
                subtitle={[finalResultLabel, finalResultGuidance].filter(Boolean).join(' — ')}
              />
            )}
          </div>
          <div className={styles.footer}>
            <Button kind="secondary" type="button" onClick={() => closeWorkspace({ discardUnsavedChanges: true })}>
              {t('cancel', 'Cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting || isLoading || !test1Result}>
              {isSubmitting ? (
                <InlineLoading description={t('saving', 'Saving')} />
              ) : (
                t('saveAndClose', 'Save and close')
              )}
            </Button>
          </div>
        </Form>
      )}
    </Workspace2>
  );
};

export default HivLabResultsWorkspace;
