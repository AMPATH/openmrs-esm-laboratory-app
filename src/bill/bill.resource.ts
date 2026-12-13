import { openmrsFetch, restBaseUrl, useConfig, useSession } from '@openmrs/esm-framework';
import useSWR, { useSWRConfig } from 'swr';
import { type BillInvoice } from '../types';
import { getHieBaseUrl, postJson } from '../utils/utils';
import { useCallback } from 'react';
import { type PreauthPreviewResponse, type OrderBillResponse } from './bill.types';

export const useBills = (patientUuid: string = '', billStatus: string = 'PENDING') => {
  const url = `${restBaseUrl}/billing/bill?patientUuid=${patientUuid}&v=custom:(uuid,patient:(uuid),lineItems:(uuid,billableService,quantity,price,item,priceName,lineItemOrder,status),status)`;

  const {
    data,
    error,
    isLoading,
    isValidating,
    mutate: mutated,
  } = useSWR<{ data: { results: Array<BillInvoice> } }>(url, openmrsFetch, {
    errorRetryCount: 2,
  });

  const results = data?.data?.results ?? [];

  return {
    bills: results,
    error,
    isLoading,
    isValidating,
    mutated,
  };
};

export function useInvalidateBills(patientUuid: string) {
  const { mutate } = useSWRConfig();
  const { hieBaseUrl } = useConfig({
    externalModuleName: '@ampath/esm-dha-workflow-app',
  });

  return useCallback(() => {
    mutate(
      (key) =>
        typeof key === 'string' &&
        (key.startsWith(`${restBaseUrl}/billing/bill?patientUuid=${patientUuid}`) ||
          (hieBaseUrl && key.startsWith(`${hieBaseUrl}/bill-order`)) ||
          (hieBaseUrl && key.startsWith(`${hieBaseUrl}/pre-auth/preview`)) ||
          (hieBaseUrl && key.startsWith(`${hieBaseUrl}/claim-preview`)) ||
          key.startsWith(`etl/odoo/billing/patient/${patientUuid}`)),
      undefined,
      { revalidate: true },
    );
  }, [mutate, patientUuid, hieBaseUrl]);
}

export const useOrderBill = (orderNumber: string) => {
  const { hieBaseUrl } = useConfig({
    externalModuleName: '@ampath/esm-dha-workflow-app',
  });
  const url = `${hieBaseUrl}/bill-order?order_no=${orderNumber}`;

  const {
    data,
    error,
    isLoading,
    isValidating,
    mutate: mutated,
  } = useSWR<{ data: OrderBillResponse }>(url, openmrsFetch);

  const results = data?.data;

  return {
    orderBill: results,
    error,
    isLoadingOrderBill: isLoading,
    isValidating,
    mutated,
  };
};

export const useOdooBills = (patientUuid: string, enableOdooBilling: boolean = false) => {
  const url = enableOdooBilling ? `etl/odoo/billing/patient/${patientUuid}` : null;

  const { data, error, isLoading } = useSWR<{
    data: {
      orders: Array<{
        order_lines: Array<{
          billing_status: string;
          openmrs_order_id: string;
        }>;
      }>;
    };
  }>(url, openmrsFetch);

  const results = data?.data;

  return {
    odooBills: results,
    error,
    isLoadingOdooBills: isLoading,
  };
};

export const usePreauthPreview = (consentToken: string) => {
  const { sessionLocation } = useSession();
  const { hieBaseUrl } = useConfig({
    externalModuleName: '@ampath/esm-dha-workflow-app',
  });
  const url = consentToken
    ? `${hieBaseUrl}/pre-auth/preview?locationUuid=${sessionLocation?.uuid}&consentToken=${consentToken}`
    : null;

  const {
    data,
    error,
    isLoading,
    isValidating,
    mutate: mutated,
  } = useSWR<{ data: PreauthPreviewResponse }>(url, openmrsFetch, {
    errorRetryCount: 2,
  });

  const results = data?.data?.results ?? [];

  return {
    preauthRequests: results,
    error,
    isLoading,
    isValidating,
    mutated,
  };
};
