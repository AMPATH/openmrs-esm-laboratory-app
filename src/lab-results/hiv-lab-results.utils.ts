import type { Order } from '@openmrs/esm-framework';

export const HIV_TEST_SET_CONCEPT_UUID = '35a77c7e-7014-44b2-932d-d68615359238';
export const HIV_TEST_GROUP_CONCEPT_UUID = '4544eade-0f9a-45c4-9425-8fa495960f50';

export const HIV_TEST_CONCEPT_UUIDS = {
  test1: 'a8999dfe-1350-11df-a1f1-0026b9348838',
  test2: 'a89c4f0e-1350-11df-a1f1-0026b9348838',
  test3: 'eae7ec5d-16f2-4764-bf42-c4924ebcaa24',
  brand: 'a8a47fa8-1350-11df-a1f1-0026b9348838',
  lotNumber: '114f33e4-0026-4962-a722-a7f8784d3895',
  expiryDate: '2550a5ec-d404-49a0-ae75-e2f82ee277a8',
} as const;

export const HIV_RESULT_CONCEPT_UUIDS = {
  positive: 'a896f3a6-1350-11df-a1f1-0026b9348838',
  negative: 'a896d2cc-1350-11df-a1f1-0026b9348838',
  invalid: '84242457-a5f4-48fe-b4e0-0e7fa2575ad8',
  inconclusive: 'a89a7ae4-1350-11df-a1f1-0026b9348838',
} as const;

export const HIV_TEST_KIT_BRAND_UUIDS = {
  trinscreen: '3f827a28-d738-4dc0-93a8-f1439d93fe12',
  standardQ: 'ab996835-26e8-45f6-b51d-fe2110954eac',
  firstResponse: 'ef44a147-c32b-491e-a5ce-e79003c90e01',
  oneStep: '22d8b9b3-378a-4ef1-9a38-e4d8b33348ea',
} as const;

export function getRepeatTestKitBrandUuids(firstTestBrand?: string): Array<string> {
  return firstTestBrand === HIV_TEST_KIT_BRAND_UUIDS.trinscreen || firstTestBrand === HIV_TEST_KIT_BRAND_UUIDS.standardQ
    ? [firstTestBrand]
    : [];
}

export type HivLabResultFormValues = {
  test1Brand?: string;
  test1LotNumber?: string;
  test1ExpiryDate?: string;
  test1Result?: string;
  test2Brand?: string;
  test2LotNumber?: string;
  test2ExpiryDate?: string;
  test2Result?: string;
  test3Brand?: string;
  test3LotNumber?: string;
  test3ExpiryDate?: string;
  test3Result?: string;
};

function hasValue(value: unknown): value is string | number {
  return value !== undefined && value !== null && value !== '';
}

function codedValue(value: unknown) {
  return hasValue(value) ? { uuid: String(value) } : null;
}

function textValue(value: unknown) {
  return hasValue(value) ? value : null;
}

function createBaseObservation(conceptUuid: string, order: Order, obsDatetime: string, formFieldPath?: string) {
  return {
    concept: { uuid: conceptUuid },
    order: { uuid: order.uuid },
    status: 'PRELIMINARY',
    obsDatetime,
    ...(formFieldPath ? { formFieldNamespace: 'O3', formFieldPath } : {}),
  };
}

function calculateExistingRetestResult(values: HivLabResultFormValues): string {
  const { test1Result, test2Result, test3Result } = values;

  if (!test1Result) {
    return '';
  }
  if (test1Result === HIV_RESULT_CONCEPT_UUIDS.negative) {
    return HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  }
  if (test1Result === HIV_RESULT_CONCEPT_UUIDS.invalid) {
    return HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  }
  if (test1Result !== HIV_RESULT_CONCEPT_UUIDS.positive) {
    return '';
  }
  if (!test2Result) {
    return '';
  }
  if (test2Result === HIV_RESULT_CONCEPT_UUIDS.invalid) {
    return HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  }

  if (test2Result === HIV_RESULT_CONCEPT_UUIDS.positive) {
    if (!test3Result) {
      return '';
    }
    if (test3Result === HIV_RESULT_CONCEPT_UUIDS.positive) return HIV_RESULT_CONCEPT_UUIDS.positive;
    return HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  }

  if (test2Result === HIV_RESULT_CONCEPT_UUIDS.negative) {
    if (!test3Result) {
      return '';
    }
    if (test3Result === HIV_RESULT_CONCEPT_UUIDS.negative) {
      return HIV_RESULT_CONCEPT_UUIDS.negative;
    }
    return HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  }

  return '';
}

export function calculateHivFinalResult(values: HivLabResultFormValues, isRetest = false): string {
  if (isRetest) {
    return calculateExistingRetestResult(values);
  }

  const { test1Result, test2Result, test3Result } = values;
  if (!test1Result) return '';
  if (test1Result === HIV_RESULT_CONCEPT_UUIDS.negative) return HIV_RESULT_CONCEPT_UUIDS.negative;
  if (test1Result === HIV_RESULT_CONCEPT_UUIDS.invalid) return HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  if (test1Result !== HIV_RESULT_CONCEPT_UUIDS.positive || !test2Result) return '';
  if (test2Result === HIV_RESULT_CONCEPT_UUIDS.invalid) return HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  if (!test3Result) return '';
  if (test3Result === HIV_RESULT_CONCEPT_UUIDS.invalid) return HIV_RESULT_CONCEPT_UUIDS.inconclusive;

  if (test2Result === HIV_RESULT_CONCEPT_UUIDS.positive) {
    return test3Result === HIV_RESULT_CONCEPT_UUIDS.positive
      ? HIV_RESULT_CONCEPT_UUIDS.positive
      : HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  }
  if (test2Result === HIV_RESULT_CONCEPT_UUIDS.negative) {
    return test3Result === HIV_RESULT_CONCEPT_UUIDS.negative
      ? HIV_RESULT_CONCEPT_UUIDS.negative
      : HIV_RESULT_CONCEPT_UUIDS.inconclusive;
  }

  return '';
}

function createTestGroup(
  testNumber: 1 | 2 | 3,
  values: HivLabResultFormValues,
  order: Order,
  obsDatetime: string,
): Record<string, unknown> | null {
  const brand = values[`test${testNumber}Brand` as keyof HivLabResultFormValues];
  const lotNumber = values[`test${testNumber}LotNumber` as keyof HivLabResultFormValues];
  const expiryDate = values[`test${testNumber}ExpiryDate` as keyof HivLabResultFormValues];
  const result = values[`test${testNumber}Result` as keyof HivLabResultFormValues];

  const resultConceptUuid =
    testNumber === 1
      ? HIV_TEST_CONCEPT_UUIDS.test1
      : testNumber === 2
      ? HIV_TEST_CONCEPT_UUIDS.test2
      : values.test2Result === HIV_RESULT_CONCEPT_UUIDS.negative
      ? HIV_TEST_CONCEPT_UUIDS.test2
      : HIV_TEST_CONCEPT_UUIDS.test3;

  const formFieldPrefix =
    testNumber === 1
      ? 'hivTestOne'
      : testNumber === 2
      ? 'hivTestTwo'
      : values.test2Result === HIV_RESULT_CONCEPT_UUIDS.negative
      ? 'hivTestA2'
      : 'hivTest3';

  const fieldSuffixes =
    testNumber === 1
      ? { brand: 'kitName', lot: 'lotNumber', expiry: 'expiryDate', result: 'testResults' }
      : testNumber === 2
      ? { brand: 'kitNameB', lot: 'lotNumberB', expiry: 'expiryDateB', result: 'testResultsB' }
      : values.test2Result === HIV_RESULT_CONCEPT_UUIDS.negative
      ? { brand: 'kitNameD', lot: 'lotNumberD', expiry: 'expiryDateD', result: 'testResultsD' }
      : { brand: 'kitNameC', lot: 'lotNumberC', expiry: 'expiryDateC', result: 'testResultsC' };

  const codedFields = [
    [HIV_TEST_CONCEPT_UUIDS.brand, brand, fieldSuffixes.brand],
    [resultConceptUuid, result, fieldSuffixes.result],
  ] as const;

  const groupMembers: Array<Record<string, unknown>> = [];

  codedFields.forEach(([conceptUuid, value, fieldPath]) => {
    const observationValue = codedValue(value);
    if (observationValue) {
      groupMembers.push({
        ...createBaseObservation(conceptUuid, order, obsDatetime, `${fieldPath}~`),
        value: observationValue,
      });
    }
  });

  const lotValue = textValue(lotNumber);
  if (lotValue !== null) {
    groupMembers.push({
      ...createBaseObservation(HIV_TEST_CONCEPT_UUIDS.lotNumber, order, obsDatetime, `${fieldSuffixes.lot}~`),
      value: lotValue,
    });
  }

  const expiryValue = textValue(expiryDate);
  if (expiryValue !== null) {
    groupMembers.push({
      ...createBaseObservation(HIV_TEST_CONCEPT_UUIDS.expiryDate, order, obsDatetime, `${fieldSuffixes.expiry}~`),
      value: expiryValue,
    });
  }

  if (!groupMembers.length) {
    return null;
  }

  return {
    ...createBaseObservation(HIV_TEST_GROUP_CONCEPT_UUID, order, obsDatetime, `${formFieldPrefix}~`),
    groupMembers,
  };
}

/** Builds the HIV test set independently from the generic nested concept panel builder. */
export function createHivLabResultObservation(
  values: HivLabResultFormValues,
  order: Order,
  obsDatetime: string = new Date().toISOString(),
  isRetest = false,
): Record<string, unknown> | null {
  const test1 = createTestGroup(1, values, order, obsDatetime);
  const test2 = createTestGroup(2, values, order, obsDatetime);
  const test3 = createTestGroup(3, values, order, obsDatetime);
  const finalResult = calculateHivFinalResult(values, isRetest);

  const groupMembers = [test1, test2, test3].filter((member): member is Record<string, unknown> => member !== null);

  if (finalResult) {
    groupMembers.push({
      ...createBaseObservation('a89c6c64-1350-11df-a1f1-0026b9348838', order, obsDatetime),
      value: codedValue(finalResult),
    });
  }

  if (!groupMembers.length) {
    return null;
  }

  return {
    ...createBaseObservation(HIV_TEST_SET_CONCEPT_UUID, order, obsDatetime),
    groupMembers,
  };
}
