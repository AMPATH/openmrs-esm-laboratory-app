import { flattenLabResultRows } from './result-rows.utils';
import type { LabOrderConcept, Observation } from '../../types';

const conceptTree = {
  uuid: 'urinalysis',
  display: 'Urinalysis',
  setMembers: [
    {
      uuid: 'macroscopy',
      display: 'Macroscopy panel',
      setMembers: [{ uuid: 'protein', display: 'Protein' }],
    },
    {
      uuid: 'microscopy',
      display: 'Microscopy panel',
      setMembers: [{ uuid: 'rbc', display: 'RBC' }],
    },
  ],
} as LabOrderConcept;
const proteinConcept = conceptTree.setMembers![0].setMembers![0];
const rbcConcept = conceptTree.setMembers![1].setMembers![0];

it('flattens observations nested inside multiple panel levels to their leaf result rows', () => {
  const observation = {
    uuid: 'urinalysis-obs',
    concept: { uuid: 'urinalysis' },
    groupMembers: [
      {
        uuid: 'macroscopy-obs',
        concept: { uuid: 'macroscopy' },
        groupMembers: [{ uuid: 'protein-obs', concept: { uuid: 'protein' }, value: 'Negative' }],
      },
      {
        uuid: 'microscopy-obs',
        concept: { uuid: 'microscopy' },
        groupMembers: [{ uuid: 'rbc-obs', concept: { uuid: 'rbc' }, value: 4 }],
      },
    ],
  } as Observation;

  expect(flattenLabResultRows(conceptTree, observation)).toEqual([
    {
      id: 'protein-obs',
      concept: proteinConcept,
      observation: observation.groupMembers![0].groupMembers![0],
    },
    {
      id: 'rbc-obs',
      concept: rbcConcept,
      observation: observation.groupMembers![1].groupMembers![0],
    },
  ]);
});

it('keeps leaf rows even when their nested observation is absent', () => {
  expect(flattenLabResultRows(conceptTree)).toEqual([
    { id: 'urinalysis:protein', concept: proteinConcept, observation: undefined },
    { id: 'urinalysis:rbc', concept: rbcConcept, observation: undefined },
  ]);
});
it('flattens repeated HIV test groups and adds Test labels', () => {
  const hivConcept = {
    uuid: '35a77c7e-7014-44b2-932d-d68615359238',
    display: 'HIV TEST SET',
    set: true,
    setMembers: [
      { uuid: 'a8999dfe-1350-11df-a1f1-0026b9348838', display: 'HIV RAPID TEST QUALITATIVE' },
      { uuid: 'a89c4f0e-1350-11df-a1f1-0026b9348838', display: 'HIV RAPID TEST 2 QUALITATIVE' },
      { uuid: 'a8a47fa8-1350-11df-a1f1-0026b9348838', display: 'HIV TEST.BRAND' },
    ],
  } as LabOrderConcept;

  const hivObservation = {
    uuid: 'hiv-root',
    concept: { uuid: hivConcept.uuid, display: 'HIV TEST SET' },
    groupMembers: [
      {
        uuid: 'test-1-group',
        concept: { uuid: '4544eade-0f9a-45c4-9425-8fa495960f50', display: 'HIV Test' },
        formFieldPath: 'hivTestOne~32',
        groupMembers: [
          {
            uuid: 'brand-1',
            concept: { uuid: 'a8a47fa8-1350-11df-a1f1-0026b9348838', display: 'HIV TEST.BRAND' },
            value: { uuid: '3f827a28-d738-4dc0-93a8-f1439d93fe12', display: 'Trinscreen' },
          },
          {
            uuid: 'test-1-result',
            concept: { uuid: 'a8999dfe-1350-11df-a1f1-0026b9348838', display: 'HIV RAPID TEST QUALITATIVE' },
            value: { uuid: 'a896f3a6-1350-11df-a1f1-0026b9348838', display: 'Positive' },
          },
        ],
      },
      {
        uuid: 'test-2-group',
        concept: { uuid: '4544eade-0f9a-45c4-9425-8fa495960f50', display: 'HIV Test' },
        formFieldPath: 'hivTestTwo~41',
        groupMembers: [
          {
            uuid: 'test-2-result',
            concept: { uuid: 'a89c4f0e-1350-11df-a1f1-0026b9348838', display: 'HIV RAPID TEST 2 QUALITATIVE' },
            value: { uuid: 'a896d2cc-1350-11df-a1f1-0026b9348838', display: 'Negative' },
          },
        ],
      },
    ],
  } as Observation;

  expect(flattenLabResultRows(hivConcept, hivObservation)).toEqual([
    expect.objectContaining({ id: 'brand-1', testLabel: 'Test 1' }),
    expect.objectContaining({ id: 'test-1-result', testLabel: 'Test 1' }),
    expect.objectContaining({ id: 'test-2-result', testLabel: 'Test 2' }),
  ]);
});

it('orders HIV Test 1, Test 2, and Test 3 rows numerically', () => {
  const hivConcept = {
    uuid: '35a77c7e-7014-44b2-932d-d68615359238',
    display: 'HIV TEST SET',
    set: true,
    setMembers: [
      { uuid: 'a8999dfe-1350-11df-a1f1-0026b9348838', display: 'HIV RAPID TEST QUALITATIVE' },
      { uuid: 'a89c4f0e-1350-11df-a1f1-0026b9348838', display: 'HIV RAPID TEST 2 QUALITATIVE' },
      { uuid: 'eae7ec5d-16f2-4764-bf42-c4924ebcaa24', display: 'HIV RAPID TEST 3 QUALITATIVE' },
    ],
  } as LabOrderConcept;

  const hivObservation = {
    uuid: 'hiv-root',
    concept: { uuid: hivConcept.uuid, display: 'HIV TEST SET' },
    groupMembers: [
      {
        uuid: 'test-3-group',
        formFieldPath: 'hivTest3~46',
        concept: { uuid: '4544eade-0f9a-45c4-9425-8fa495960f50', display: 'HIV Test' },
        groupMembers: [
          {
            uuid: 'test-3-result',
            concept: { uuid: 'eae7ec5d-16f2-4764-bf42-c4924ebcaa24', display: 'HIV RAPID TEST 3 QUALITATIVE' },
            value: { uuid: 'a896f3a6-1350-11df-a1f1-0026b9348838', display: 'Positive' },
          },
        ],
      },
      {
        uuid: 'test-1-group',
        formFieldPath: 'hivTestOne~32',
        concept: { uuid: '4544eade-0f9a-45c4-9425-8fa495960f50', display: 'HIV Test' },
        groupMembers: [
          {
            uuid: 'test-1-result',
            concept: { uuid: 'a8999dfe-1350-11df-a1f1-0026b9348838', display: 'HIV RAPID TEST QUALITATIVE' },
            value: { uuid: 'a896f3a6-1350-11df-a1f1-0026b9348838', display: 'Positive' },
          },
        ],
      },
      {
        uuid: 'test-2-group',
        formFieldPath: 'hivTestTwo~41',
        concept: { uuid: '4544eade-0f9a-45c4-9425-8fa495960f50', display: 'HIV Test' },
        groupMembers: [
          {
            uuid: 'test-2-result',
            concept: { uuid: 'a89c4f0e-1350-11df-a1f1-0026b9348838', display: 'HIV RAPID TEST 2 QUALITATIVE' },
            value: { uuid: 'a896d2cc-1350-11df-a1f1-0026b9348838', display: 'Negative' },
          },
        ],
      },
    ],
  } as Observation;

  const rows = flattenLabResultRows(hivConcept, hivObservation);
  expect(rows.map((row) => row.testLabel)).toEqual(['Test 1', 'Test 2', 'Test 3']);
});

it('keeps leaf rows even when their nested observation is absent', () => {
  expect(flattenLabResultRows(conceptTree)).toEqual([
    { id: 'urinalysis:protein', concept: proteinConcept, observation: undefined },
    { id: 'urinalysis:rbc', concept: rbcConcept, observation: undefined },
  ]);
});
