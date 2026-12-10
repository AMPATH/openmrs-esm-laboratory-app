import type { Order } from '@openmrs/esm-framework';
import { AUTO_RETEST_MARKER, canOfferHivRetest, isPositiveResult, isThreeHivTestsPositive } from './auto-retest.utils';

const config = {
  enableHivAutoRetest: true,
  hivAutoRetestConceptUuids: ['hiv-test-concept'],
  hivPositiveAnswerUuid: 'positive-answer',
  hivInconclusiveAnswerUuid: 'inconclusive-answer',
  hivTestSetConceptUuid: '35a77c7e-7014-44b2-932d-d68615359238',
  hivTestGroupConceptUuid: '4544eade-0f9a-45c4-9425-8fa495960f50',
  hivTest1ResultConceptUuid: 'a8999dfe-1350-11df-a1f1-0026b9348838',
  hivTest2ResultConceptUuid: 'a89c4f0e-1350-11df-a1f1-0026b9348838',
  hivTest3ResultConceptUuid: 'eae7ec5d-16f2-4764-bf42-c4924ebcaa24',
  hivTest3AlternateResultConceptUuid: 'a89c4f0e-1350-11df-a1f1-0026b9348838',
};

const initialOrder = {
  uuid: 'initial-order',
  concept: { uuid: 'hiv-test-concept' },
  dateActivated: '2026-01-01T10:00:00Z',
} as Order;

it('detects a configured coded positive answer recursively', () => {
  expect(
    isPositiveResult([{ concept: { uuid: 'result' }, value: { uuid: 'positive-answer' } }], 'positive-answer'),
  ).toBe(true);
  expect(isPositiveResult([{ value: { uuid: 'negative-answer' } }], 'positive-answer')).toBe(false);
});

it('does not allow a marked retest to bypass the three-positive requirement', () => {
  const retest = {
    ...initialOrder,
    uuid: 'retest-order',
    dateActivated: '2026-01-02T10:00:00Z',
    commentToFulfiller: `${AUTO_RETEST_MARKER} originalOrder=initial-order]`,
  } as Order;
  expect(canOfferHivRetest(retest, [{ value: { uuid: 'negative-answer' } }], config)).toBe(false);

  const testResult = (conceptUuid: string) => ({
    concept: { uuid: conceptUuid },
    value: { uuid: 'positive-answer' },
  });
  const threePositiveResults = [
    {
      concept: { uuid: config.hivTestGroupConceptUuid },
      formFieldPath: 'hivTestOne~32',
      groupMembers: [testResult(config.hivTest1ResultConceptUuid)],
    },
    {
      concept: { uuid: config.hivTestGroupConceptUuid },
      formFieldPath: 'hivTestTwo~41',
      groupMembers: [testResult(config.hivTest2ResultConceptUuid)],
    },
    {
      concept: { uuid: config.hivTestGroupConceptUuid },
      formFieldPath: 'hivTest3~46',
      groupMembers: [testResult(config.hivTest3ResultConceptUuid)],
    },
  ];
  expect(canOfferHivRetest(retest, threePositiveResults, config)).toBe(true);
});

it('does not offer a retest for an initial negative result', () => {
  expect(canOfferHivRetest(initialOrder, [{ value: { uuid: 'negative-answer' } }], config)).toBe(false);
});

it('offers an initial retest only when Test 1, Test 2, and Test 3 are positive', () => {
  const testResult = (conceptUuid: string) => ({
    concept: { uuid: conceptUuid },
    value: { uuid: 'positive-answer' },
  });
  const threePositiveResults = [
    {
      concept: { uuid: config.hivTestGroupConceptUuid },
      formFieldPath: 'hivTestOne~32',
      groupMembers: [testResult(config.hivTest1ResultConceptUuid)],
    },
    {
      concept: { uuid: config.hivTestGroupConceptUuid },
      formFieldPath: 'hivTestTwo~41',
      groupMembers: [testResult(config.hivTest2ResultConceptUuid)],
    },
    {
      concept: { uuid: config.hivTestGroupConceptUuid },
      formFieldPath: 'hivTestA2~46',
      groupMembers: [testResult(config.hivTest3ResultConceptUuid)],
    },
  ];

  expect(isThreeHivTestsPositive(threePositiveResults, 'positive-answer', config)).toBe(true);
  expect(canOfferHivRetest(initialOrder, threePositiveResults, config)).toBe(true);

  const unorderedResults = [threePositiveResults[2], threePositiveResults[0], threePositiveResults[1]];
  expect(isThreeHivTestsPositive(unorderedResults, 'positive-answer', config)).toBe(true);

  const test3Negative = structuredClone(threePositiveResults);
  (test3Negative[2].groupMembers[0].value as { uuid: string }).uuid = 'negative-answer';
  expect(isThreeHivTestsPositive(test3Negative, 'positive-answer', config)).toBe(false);
  expect(canOfferHivRetest(initialOrder, test3Negative, config)).toBe(false);
});

it('recognizes a positive alternate Test Three result in its own group', () => {
  const resultGroup = (formFieldPath: string, resultConceptUuid: string) => ({
    concept: { uuid: config.hivTestGroupConceptUuid },
    formFieldPath,
    groupMembers: [
      {
        concept: { uuid: resultConceptUuid },
        value: { uuid: 'positive-answer' },
      },
    ],
  });

  expect(
    isThreeHivTestsPositive(
      [
        resultGroup('hivTestOne~1', config.hivTest1ResultConceptUuid),
        resultGroup('hivTestTwo~2', config.hivTest2ResultConceptUuid),
        resultGroup('hivTestA2~3', config.hivTest3AlternateResultConceptUuid),
      ],
      'positive-answer',
      config,
    ),
  ).toBe(true);
});

it('does not offer an initial retest for only one positive or inconclusive result', () => {
  expect(canOfferHivRetest(initialOrder, [{ value: { uuid: 'positive-answer' } }], config)).toBe(false);
  expect(canOfferHivRetest(initialOrder, [{ value: { uuid: 'inconclusive-answer' } }], config)).toBe(false);
  expect(canOfferHivRetest(initialOrder, [{ value: { uuid: 'negative-answer' } }], config)).toBe(false);
  expect(
    canOfferHivRetest(initialOrder, [{ value: { uuid: 'positive-answer' } }], {
      ...config,
      enableHivAutoRetest: false,
    }),
  ).toBe(false);
});
