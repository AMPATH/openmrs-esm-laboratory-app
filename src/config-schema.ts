import { Type, validators } from '@openmrs/esm-framework';

const allowedLabTableColumns = [
  'name',
  'urgency',
  'age',
  'dob',
  'sex',
  'totalOrders',
  'action',
  'phoneNumber',
  'patientId',
  'priority',
  'status',
] as const;
type LabTableColumnName = (typeof allowedLabTableColumns)[number];

export const configSchema = {
  laboratoryOrderTypeUuid: {
    _type: Type.String,
    _default: '53eb4768-1359-11df-a1f1-0026b9348838',
    _description: 'UUID for orderType',
  },
  medicalSupplyOrderTypeUuid: {
    _type: Type.UUID,
    _default: '58ea528c-8f62-45f0-86a2-f7d1327b8c56',
    _description: 'Order type UUID used by the Medical Supply order basket panel.',
  },
  labTableColumns: {
    _type: Type.Array,
    _default: [
      'name',
      'urgency',
      'age',
      'sex',
      'phoneNumber',
      'patientId',
      'priority',
      'status',
      'totalOrders',
      'action',
    ] as Array<LabTableColumnName>,
    _description: 'The columns to display in the lab table. Allowed values: ' + allowedLabTableColumns.join(', '),
    _elements: {
      _type: Type.String,
      _validators: [validators.oneOf(allowedLabTableColumns)],
    },
  },
  patientIdIdentifierTypeUuid: {
    _type: Type.Array,
    _default: ['e88dc246-3614-4ee3-8141-1f2a83054e72', '58a47054-1359-11df-a1f1-0026b9348838'],
    _description: 'Needed if the "id" column of "labTableColumns" is used. Is the OpenMRS ID by default.',
  },
  usePreferredPatientIdentifier: {
    _type: Type.Boolean,
    _default: false,
    _description:
      "When true (default), the patientId column shows an identifier only when it is both preferred and matches patientIdIdentifierTypeUuid. When false, any identifier of the configured type is shown regardless of preferred status, with a fallback to the patient's preferred identifier of any type.",
  },
  personAttributeTypeUuid: {
    _type: Type.Array,
    _default: ['72a759a8-1359-11df-a1f1-0026b9348838'],
    _description: 'Needed for displaying person attributes',
  },
  enableReviewingLabResultsBeforeApproval: {
    _type: Type.Boolean,
    _default: true,
    _description:
      'Enable reviewing lab results before final approval. When enabled, lab results will be submitted for review before being approved and finalized.',
  },
  enableHivAutoRetest: {
    _type: Type.Boolean,
    _default: true,
    _description: 'Allow users to order configured HIV retests when result criteria are met.',
  },
  hivAutoRetestConceptUuids: {
    _type: Type.Array,
    _default: ['35a77c7e-7014-44b2-932d-d68615359238', 'a8999dfe-1350-11df-a1f1-0026b9348838'],
    _description: 'Concept UUIDs eligible for automatic HIV retesting. Configure per environment.',
    _elements: { _type: Type.String },
  },
  hivPositiveAnswerUuid: {
    _type: Type.String,
    _default: 'a896f3a6-1350-11df-a1f1-0026b9348838',
    _description: 'UUID of the coded answer representing a positive HIV result. Configure per environment.',
  },
  hivInconclusiveAnswerUuid: {
    _type: Type.String,
    _default: 'a89a7ae4-1350-11df-a1f1-0026b9348838',
    _description:
      'UUID of the coded answer representing an inconclusive HIV result (for example INDETERMINATE). Configure per environment.',
  },
  filterByCurrentLocation: {
    _type: Type.Boolean,
    _default: false,
    _description: 'Enable filtering lab requests by current location',
  },
  laboratoryServiceTypedUuid: {
    _type: Type.UUID,
    _default: '5adeb9de-5545-4272-add4-a661005f727e',
    _description: 'Laboratory billable service type',
  },
  serviceUuid: {
    _type: Type.UUID,
    _default: '2d4472e2-d7ab-4430-8e0e-a9ffcd809bf4',
    _description: 'Service Uuid for filtering queues',
  },
  enableOdooBilling: {
    _type: Type.Boolean,
    _default: false,
    _description: 'Enable Odoo billing',
  },
  blockedPaymentModes: {
    _type: Type.Array,
    _default: ['BANK', 'MOBILE-MONEY', 'CASH'],
    _description: 'Payment modes that require bill generation before picking an order',
  },
  hivTestSetConceptUuid: {
    _type: Type.String,
    _default: '35a77c7e-7014-44b2-932d-d68615359238',
    _description: 'UUID of the HIV Test Set panel/orderable concept.',
  },
  hivTestGroupConceptUuid: {
    _type: Type.String,
    _default: '4544eade-0f9a-45c4-9425-8fa495960f50',
    _description: 'UUID of the observation group concept used for each HIV test.',
  },
  hivTest1ResultConceptUuid: {
    _type: Type.String,
    _default: 'a8999dfe-1350-11df-a1f1-0026b9348838',
    _description: 'UUID of the HIV Test 1 result concept.',
  },
  hivTest2ResultConceptUuid: {
    _type: Type.String,
    _default: 'a89c4f0e-1350-11df-a1f1-0026b9348838',
    _description: 'UUID of the HIV Test 2 result concept.',
  },
  hivTest3ResultConceptUuid: {
    _type: Type.String,
    _default: 'eae7ec5d-16f2-4764-bf42-c4924ebcaa24',
    _description: 'UUID of the HIV Test 3 result concept for the positive-branch algorithm.',
  },
  hivTest3AlternateResultConceptUuid: {
    _type: Type.String,
    _default: 'a89c4f0e-1350-11df-a1f1-0026b9348838',
    _description: 'UUID of the HIV Test 3 result concept for the negative-branch algorithm.',
  },
};

export type Config = {
  enableReviewingLabResultsBeforeApproval: boolean;
  enableHivAutoRetest: boolean;
  hivAutoRetestConceptUuids: Array<string>;
  hivPositiveAnswerUuid: string;
  laboratoryOrderTypeUuid: string;
  medicalSupplyOrderTypeUuid: string;
  labTableColumns: Array<LabTableColumnName>;
  personAttributeTypeUuid: Array<string>;
  patientIdIdentifierTypeUuid: Array<string>;
  usePreferredPatientIdentifier: boolean;
  filterByCurrentLocation: boolean;
  laboratoryServiceTypedUuid: string;
  serviceUuid: string;
  enableOdooBilling: boolean;
  blockedPaymentModes: Array<string>;
  hivInconclusiveAnswerUuid: string;
  hivTestSetConceptUuid: string;
  hivTestGroupConceptUuid: string;
  hivTest1ResultConceptUuid: string;
  hivTest2ResultConceptUuid: string;
  hivTest3ResultConceptUuid: string;
  hivTest3AlternateResultConceptUuid: string;
};
