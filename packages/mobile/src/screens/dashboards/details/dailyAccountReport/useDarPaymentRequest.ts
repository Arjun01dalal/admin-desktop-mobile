import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { createPaymentEntry, darApiErrorMessage, type BalanceImagePart, type DaySheetItem } from './api';
import { pickDarImage } from './pickDarImage';
import { EMPTY_PAYMENT_REQUEST_FORM, type PaymentRequestFormState, type UpdatedBy } from './types';

/** Create-payment-request sheet state (type / category / instrument + payment note + proof). */
export function useDarPaymentRequest(updatedBy: UpdatedBy) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<PaymentRequestFormState>(EMPTY_PAYMENT_REQUEST_FORM);
  const [image, setImage] = useState<BalanceImagePart | null>(null);
  const [saving, setSaving] = useState(false);

  const openRequest = useCallback((row: DaySheetItem) => {
    const midId = String(row.midId || '').trim();
    setForm({ ...EMPTY_PAYMENT_REQUEST_FORM, midId, midLabel: row.mid || midId });
    setImage(null);
    setOpen(true);
  }, []);

  const pickImage = async () => {
    const picked = await pickDarImage('payment');
    if (picked) setImage(picked);
  };

  const submit = async () => {
    if (!form.midId) {
      Alert.alert('Select a MID / phone');
      return;
    }
    if (!updatedBy.userId) {
      Alert.alert('User session missing');
      return;
    }
    setSaving(true);
    try {
      await createPaymentEntry({
        midId: form.midId,
        type: form.type,
        category: form.category,
        instrument: form.instrument,
        withdrawalId: form.withdrawalId,
        remark: form.remark,
        payment: {
          payeeName: form.payeeName,
          accountNumber: form.accountNumber,
          ifscCode: form.ifscCode,
          upiId: form.upiId,
          amount: form.amount,
          utr: form.utr,
          txnDate: form.txnDate,
          text: form.text,
        },
        image,
        updatedBy,
      });
      Alert.alert('Saved', 'Payment request created');
      setOpen(false);
      setForm(EMPTY_PAYMENT_REQUEST_FORM);
      setImage(null);
    } catch (error) {
      Alert.alert('Error', darApiErrorMessage(error, 'Failed to create payment request'));
    } finally {
      setSaving(false);
    }
  };

  return { open, setOpen, form, setForm, image, saving, openRequest, pickImage, submit };
}
