import type { Order } from '@openmrs/esm-framework';

export const AUTO_RETEST_MARKER = 'AUTORETEST';
export const LEGACY_AUTO_RETEST_MARKER = '[AUTO-HIV-RETEST';

export function getAutoRetestMarkers(originalOrderUuid: string): Array<string> {
  return [
    `[${AUTO_RETEST_MARKER} originalOrder=${originalOrderUuid}]`,
    `${LEGACY_AUTO_RETEST_MARKER} originalOrder=${originalOrderUuid}]`,
  ];
}

export interface AutoRetestConfig {
  enableHivAutoRetest: boolean;
  hivAutoRetestConceptUuids: Array<string>;
  hivPositiveAnswerUuid: string;
  hivInconclusiveAnswerUuid?: string;
  hivTestSetConceptUuid: string;
  hivTestGroupConceptUuid: string;
  hivTest1ResultConceptUuid: string;
  hivTest2ResultConceptUuid: string;
  hivTest3ResultConceptUuid: string;
  hivTest3AlternateResultConceptUuid: string;
}

function containsAnswer(value: unknown, answerUuid: string): boolean {
  if (value === answerUuid) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => containsAnswer(item, answerUuid));
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return record.uuid === answerUuid || Object.values(record).some((item) => containsAnswer(item, answerUuid));
  }
  return false;
}

export function isPositiveResult(results: Array<unknown>, positiveAnswerUuid: string): boolean {
  return Boolean(positiveAnswerUuid) && containsAnswer(results, positiveAnswerUuid);
}

export function isPositiveOrInconclusiveResult(
  results: Array<unknown>,
  positiveAnswerUuid: string,
  inconclusiveAnswerUuid?: string,
): boolean {
  return (
    isPositiveResult(results, positiveAnswerUuid) ||
    Boolean(inconclusiveAnswerUuid && containsAnswer(results, inconclusiveAnswerUuid))
  );
}

export function isAutoRetest(order: { commentToFulfiller?: string | null }): boolean {
  return Boolean(
    order.commentToFulfiller?.includes(AUTO_RETEST_MARKER) ||
      order.commentToFulfiller?.includes(LEGACY_AUTO_RETEST_MARKER),
  );
}

export function canOfferHivRetest(order: Order, results: Array<unknown>, config: AutoRetestConfig): boolean {
  if (
    !config.enableHivAutoRetest ||
    !config.hivPositiveAnswerUuid ||
    !config.hivAutoRetestConceptUuids.includes(order.concept?.uuid ?? '')
  ) {
    return false;
  }

  return isThreeHivTestsPositive(results, config.hivPositiveAnswerUuid, {
    hivTestGroupConceptUuid: config.hivTestGroupConceptUuid,
    hivTest1ResultConceptUuid: config.hivTest1ResultConceptUuid,
    hivTest2ResultConceptUuid: config.hivTest2ResultConceptUuid,
    hivTest3ResultConceptUuid: config.hivTest3ResultConceptUuid,
    hivTest3AlternateResultConceptUuid: config.hivTest3AlternateResultConceptUuid,
  });
}

export function isThreeHivTestsPositive(
  results: Array<unknown>,
  positiveAnswerUuid: string,
  config: Pick<
    AutoRetestConfig,
    | 'hivTestGroupConceptUuid'
    | 'hivTest1ResultConceptUuid'
    | 'hivTest2ResultConceptUuid'
    | 'hivTest3ResultConceptUuid'
    | 'hivTest3AlternateResultConceptUuid'
  >,
): boolean {
  if (!positiveAnswerUuid) return false;

  const testGroups: Array<Record<string, unknown>> = [];

  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== 'object') return;

    const record = value as Record<string, unknown>;
    const concept = record.concept as Record<string, unknown> | undefined;
    if (concept?.uuid === config.hivTestGroupConceptUuid) {
      testGroups.push(record);
    }
    visit(record.groupMembers);
  };

  visit(results);
  if (testGroups.length < 3) return false;

  const testResultConcepts = [
    [config.hivTest1ResultConceptUuid],
    [config.hivTest2ResultConceptUuid],
    [config.hivTest3ResultConceptUuid, config.hivTest3AlternateResultConceptUuid],
  ];

  const positiveGroupIndices = testGroups.map((group) => {
    const members = group.groupMembers;
    if (!Array.isArray(members)) return [];

    return testResultConcepts.map((conceptUuids) =>
      members.some((member) => {
        if (!member || typeof member !== 'object') return false;
        const record = member as Record<string, unknown>;
        const concept = record.concept as Record<string, unknown> | undefined;

        return conceptUuids.includes(String(concept?.uuid ?? '')) && containsAnswer(record.value, positiveAnswerUuid);
      }),
    );
  });

  const assignDistinctGroups = (testIndex: number, usedGroupIndices: Set<number>): boolean => {
    if (testIndex === testResultConcepts.length) return true;

    return positiveGroupIndices.some(
      (matches, groupIndex) =>
        matches[testIndex] &&
        !usedGroupIndices.has(groupIndex) &&
        assignDistinctGroups(testIndex + 1, new Set([...usedGroupIndices, groupIndex])),
    );
  };

  return assignDistinctGroups(0, new Set());
}
