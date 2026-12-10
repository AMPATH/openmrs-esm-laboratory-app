import type { Order } from '@openmrs/esm-framework';
import {
  HIV_RESULT_CONCEPT_UUIDS,
  HIV_TEST_KIT_BRAND_UUIDS,
  HIV_TEST_CONCEPT_UUIDS,
  HIV_TEST_SET_CONCEPT_UUID,
  calculateHivFinalResult,
  createHivLabResultObservation,
  getRepeatTestKitBrandUuids,
  type HivLabResultFormValues,
} from './hiv-lab-results.utils';

const order = { uuid: 'order-uuid' } as Order;

it('restricts a repeat test kit to the kit used for Test One', () => {
  expect(getRepeatTestKitBrandUuids(HIV_TEST_KIT_BRAND_UUIDS.trinscreen)).toEqual([
    HIV_TEST_KIT_BRAND_UUIDS.trinscreen,
  ]);
  expect(getRepeatTestKitBrandUuids(HIV_TEST_KIT_BRAND_UUIDS.standardQ)).toEqual([HIV_TEST_KIT_BRAND_UUIDS.standardQ]);
  expect(getRepeatTestKitBrandUuids()).toEqual([]);
});

it('calculates a negative final result after a negative first test', () => {
  expect(
    calculateHivFinalResult({
      test1Result: HIV_RESULT_CONCEPT_UUIDS.negative,
    }),
  ).toBe(HIV_RESULT_CONCEPT_UUIDS.negative);
});

it('calculates an inconclusive final result for a positive then invalid second test', () => {
  expect(
    calculateHivFinalResult({
      test1Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test2Result: HIV_RESULT_CONCEPT_UUIDS.invalid,
    }),
  ).toBe(HIV_RESULT_CONCEPT_UUIDS.inconclusive);
});

it('follows first-tester outcomes when the repeated first test is non-reactive or reactive', () => {
  expect(
    calculateHivFinalResult({
      test1Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test2Result: HIV_RESULT_CONCEPT_UUIDS.negative,
      test3Result: HIV_RESULT_CONCEPT_UUIDS.positive,
    }),
  ).toBe(HIV_RESULT_CONCEPT_UUIDS.inconclusive);

  expect(
    calculateHivFinalResult({
      test1Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test2Result: HIV_RESULT_CONCEPT_UUIDS.negative,
      test3Result: HIV_RESULT_CONCEPT_UUIDS.negative,
    }),
  ).toBe(HIV_RESULT_CONCEPT_UUIDS.negative);

  expect(
    calculateHivFinalResult({
      test1Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test2Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test3Result: HIV_RESULT_CONCEPT_UUIDS.negative,
    }),
  ).toBe(HIV_RESULT_CONCEPT_UUIDS.inconclusive);

  expect(
    calculateHivFinalResult({
      test1Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test2Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test3Result: HIV_RESULT_CONCEPT_UUIDS.positive,
    }),
  ).toBe(HIV_RESULT_CONCEPT_UUIDS.positive);
});

it('keeps negative first-tester results final without requesting more tests', () => {
  expect(
    calculateHivFinalResult({
      test1Result: HIV_RESULT_CONCEPT_UUIDS.negative,
      test2Result: HIV_RESULT_CONCEPT_UUIDS.negative,
      test3Result: HIV_RESULT_CONCEPT_UUIDS.negative,
    }),
  ).toBe(HIV_RESULT_CONCEPT_UUIDS.negative);
});

it('preserves the current final-result behavior for marked retests', () => {
  expect(
    calculateHivFinalResult(
      {
        test1Result: HIV_RESULT_CONCEPT_UUIDS.negative,
        test2Result: HIV_RESULT_CONCEPT_UUIDS.negative,
        test3Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      },
      true,
    ),
  ).toBe(HIV_RESULT_CONCEPT_UUIDS.inconclusive);
});

it('does not calculate a final result until the required tests are present', () => {
  expect(
    calculateHivFinalResult({
      test1Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test2Result: HIV_RESULT_CONCEPT_UUIDS.positive,
    }),
  ).toBe('');
});

it('records a retest with negative first and second tests and a selected third-test kit', () => {
  const observation = createHivLabResultObservation(
    {
      test1Result: HIV_RESULT_CONCEPT_UUIDS.negative,
      test2Brand: '22d8b9b3-378a-4ef1-9a38-e4d8b33348ea',
      test2Result: HIV_RESULT_CONCEPT_UUIDS.negative,
      test3Brand: 'ab996835-26e8-45f6-b51d-fe2110954eac',
      test3Result: HIV_RESULT_CONCEPT_UUIDS.negative,
    },
    order,
  );

  expect(observation?.groupMembers).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        formFieldPath: 'hivTestA2~',
        groupMembers: expect.arrayContaining([
          expect.objectContaining({
            concept: { uuid: HIV_TEST_CONCEPT_UUIDS.brand },
            value: { uuid: 'ab996835-26e8-45f6-b51d-fe2110954eac' },
          }),
        ]),
      }),
    ]),
  );
});

it('records First Response for the first-tester third-test branch after a reactive second test', () => {
  const observation = createHivLabResultObservation(
    {
      test1Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test2Result: HIV_RESULT_CONCEPT_UUIDS.positive,
      test3Brand: 'ef44a147-c32b-491e-a5ce-e79003c90e01',
      test3Result: HIV_RESULT_CONCEPT_UUIDS.positive,
    },
    order,
  );

  expect(observation?.groupMembers).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        formFieldPath: 'hivTest3~',
        groupMembers: expect.arrayContaining([
          expect.objectContaining({
            concept: { uuid: HIV_TEST_CONCEPT_UUIDS.brand },
            value: { uuid: 'ef44a147-c32b-491e-a5ce-e79003c90e01' },
          }),
        ]),
      }),
    ]),
  );
});

it('builds a dedicated HIV test-set observation with separate test groups', () => {
  const values: HivLabResultFormValues = {
    test1Brand: '3f827a28-d738-4dc0-93a8-f1439d93fe12',
    test1LotNumber: 'LOT-1',
    test1ExpiryDate: '2030-12-31',
    test1Result: HIV_RESULT_CONCEPT_UUIDS.positive,
    test2Brand: '22d8b9b3-378a-4ef1-9a38-e4d8b33348ea',
    test2LotNumber: 'LOT-2',
    test2ExpiryDate: '2030-12-31',
    test2Result: HIV_RESULT_CONCEPT_UUIDS.negative,
    test3Brand: 'ab996835-26e8-45f6-b51d-fe2110954eac',
    test3LotNumber: 'LOT-3',
    test3ExpiryDate: '2030-12-31',
    test3Result: HIV_RESULT_CONCEPT_UUIDS.negative,
  };

  expect(createHivLabResultObservation(values, order, '2026-12-09T13:20:00.188Z')).toEqual(
    expect.objectContaining({
      concept: { uuid: HIV_TEST_SET_CONCEPT_UUID },
      order: { uuid: 'order-uuid' },
      status: 'PRELIMINARY',
      obsDatetime: '2026-12-09T13:20:00.188Z',
      groupMembers: expect.arrayContaining([
        expect.objectContaining({
          groupMembers: expect.arrayContaining([
            expect.objectContaining({
              concept: { uuid: HIV_TEST_CONCEPT_UUIDS.test1 },
              value: { uuid: HIV_RESULT_CONCEPT_UUIDS.positive },
            }),
          ]),
        }),
        expect.objectContaining({
          formFieldNamespace: 'O3',
          formFieldPath: 'hivTestA2~',
          groupMembers: expect.arrayContaining([
            expect.objectContaining({
              concept: { uuid: HIV_TEST_CONCEPT_UUIDS.test2 },
              value: { uuid: HIV_RESULT_CONCEPT_UUIDS.negative },
              formFieldNamespace: 'O3',
              formFieldPath: 'testResultsD~',
            }),
          ]),
        }),
        expect.objectContaining({
          formFieldPath: 'hivTestTwo~',
          groupMembers: expect.arrayContaining([
            expect.objectContaining({
              concept: { uuid: HIV_TEST_CONCEPT_UUIDS.test2 },
              value: { uuid: HIV_RESULT_CONCEPT_UUIDS.negative },
            }),
          ]),
        }),
      ]),
    }),
  );
});

it('returns null when no HIV values are available', () => {
  expect(createHivLabResultObservation({}, order)).toBeNull();
});
