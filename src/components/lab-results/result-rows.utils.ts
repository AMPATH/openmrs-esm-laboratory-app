import type { LabOrderConcept, Observation } from '../../types';

export interface LabResultRowData {
  id: string;
  concept: LabOrderConcept;
  observation?: Observation;
  testLabel?: string;
}

/** Flattens nested panel concepts and their matching observation groups into displayable leaf rows. */
export function flattenLabResultRows(
  concept: LabOrderConcept,
  observation?: Observation,
  parentId = concept.uuid,
): Array<LabResultRowData> {
  if (concept.uuid === HIV_TEST_SET_UUID && observation) {
    return flattenHivLabResultRows(concept, observation);
  }

  if (!concept.setMembers?.length) {
    return [
      {
        id: observation?.uuid ?? `${parentId}:${concept.uuid}`,
        concept,
        observation,
      },
    ];
  }

  return concept.setMembers.flatMap((member) => {
    const memberObservation = observation?.groupMembers?.find(
      (groupMember) => groupMember.concept?.uuid === member.uuid,
    );
    return flattenLabResultRows(member, memberObservation, observation?.uuid ?? parentId);
  });
}

const HIV_TEST_SET_UUID = '35a77c7e-7014-44b2-932d-d68615359238';
const HIV_TEST_GROUP_UUID = '4544eade-0f9a-45c4-9425-8fa495960f50';
const HIV_TEST_RESULT_UUIDS = {
  test1: 'a8999dfe-1350-11df-a1f1-0026b9348838',
  test2: 'a89c4f0e-1350-11df-a1f1-0026b9348838',
  test3: 'eae7ec5d-16f2-4764-bf42-c4924ebcaa24',
  test3Alternate: 'a89c4f0e-1350-11df-a1f1-0026b9348838',
  brand: 'a8a47fa8-1350-11df-a1f1-0026b9348838',
  lotNumber: '114f33e4-0026-4962-a722-a7f8784d3895',
  expiryDate: '2550a5ec-d404-49a0-ae75-e2f82ee277a8',
  finalResult: 'a89c6c64-1350-11df-a1f1-0026b9348838',
};

function getHivTestLabel(testGroup: Observation, testGroups: Array<Observation>): string {
  const memberWithFormPath = testGroup.groupMembers?.find((member) => member.formFieldPath);
  const formPath = testGroup.formFieldPath ?? memberWithFormPath?.formFieldPath ?? '';

  if (formPath.includes('hivTestOne') || formPath.includes('kitName~') || formPath.includes('testResults~')) {
    return 'Test 1';
  }
  if (formPath.includes('hivTestTwo') || formPath.includes('kitNameB') || formPath.includes('testResultsB')) {
    return 'Test 2';
  }
  if (
    formPath.includes('hivTestA2') ||
    formPath.includes('hivTest3') ||
    formPath.includes('kitNameC') ||
    formPath.includes('kitNameD') ||
    formPath.includes('testResultsC') ||
    formPath.includes('testResultsD')
  ) {
    return 'Test 3';
  }

  const resultMember = testGroup.groupMembers?.find((member) =>
    [HIV_TEST_RESULT_UUIDS.test1, HIV_TEST_RESULT_UUIDS.test2, HIV_TEST_RESULT_UUIDS.test3].includes(
      member.concept?.uuid ?? '',
    ),
  );

  if (resultMember?.concept?.uuid === HIV_TEST_RESULT_UUIDS.test1) return 'Test 1';
  if (resultMember?.concept?.uuid === HIV_TEST_RESULT_UUIDS.test3) return 'Test 3';
  if (resultMember?.concept?.uuid === HIV_TEST_RESULT_UUIDS.test2) {
    const previousTest2Groups = testGroups
      .slice(0, testGroups.indexOf(testGroup))
      .filter((group) =>
        group.groupMembers?.some((member) => member.concept?.uuid === HIV_TEST_RESULT_UUIDS.test2),
      ).length;
    return previousTest2Groups === 0 ? 'Test 2' : 'Test 3';
  }

  return 'Test';
}

function flattenHivLabResultRows(concept: LabOrderConcept, observation: Observation): Array<LabResultRowData> {
  const testGroups = observation.groupMembers?.filter((member) => member.concept?.uuid === HIV_TEST_GROUP_UUID);

  if (!testGroups?.length) {
    return [];
  }

  const rows: Array<LabResultRowData> = [];

  testGroups
    .slice()
    .sort((groupA, groupB) => {
      const rank = (group: Observation) => {
        const label = getHivTestLabel(group, testGroups);
        if (label === 'Test 1') return 1;
        if (label === 'Test 2') return 2;
        if (label === 'Test 3') return 3;
        return 4;
      };
      return rank(groupA) - rank(groupB);
    })
    .forEach((testGroup) => {
      const testLabel = getHivTestLabel(testGroup, testGroups);

      testGroup.groupMembers?.forEach((member) => {
        const memberConcept = concept.setMembers?.find((candidate) => candidate.uuid === member.concept?.uuid);

        if (memberConcept) {
          rows.push({
            id: member.uuid ?? `${testGroup.uuid ?? testLabel}:${memberConcept.uuid}`,
            concept: memberConcept,
            observation: member,
            testLabel,
          });
        } else if (member.concept?.uuid && member.concept?.display) {
          rows.push({
            id: member.uuid,
            concept: {
              uuid: member.concept.uuid,
              display: member.concept.display,
              set: false,
              setMembers: [],
            } as unknown as LabOrderConcept,
            observation: member,
            testLabel,
          });
        }
      });
    });

  const finalResult = observation.groupMembers?.find(
    (member) => member.concept?.uuid === HIV_TEST_RESULT_UUIDS.finalResult,
  );
  if (finalResult) {
    const finalConcept =
      concept.setMembers?.find((candidate) => candidate.uuid === finalResult.concept?.uuid) ??
      ({
        uuid: finalResult.concept.uuid,
        display: 'Final result',
        set: false,
        setMembers: [],
      } as unknown as LabOrderConcept);

    rows.push({
      id: finalResult.uuid,
      concept: finalConcept,
      observation: finalResult,
      testLabel: 'Final result',
    });
  }

  return rows;
}
