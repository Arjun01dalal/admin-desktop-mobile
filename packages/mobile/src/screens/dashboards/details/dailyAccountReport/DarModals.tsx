import React, { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ACCOUNT_TYPES,
  bankOptionLabel,
  categoryLabel,
  PAYMENT_ENTRY_CATEGORY_OPTIONS,
  PAYMENT_ENTRY_TYPE_OPTIONS,
} from '@astro/shared/dailyAccountReport';

import type { AssignFormState, BankFormState, EntryMode, MidFormState, PaymentRequestFormState } from './types';
import type { BalanceImagePart, BankAccount, MidRecord, SubAdminOption } from './api';
import { styles } from './DailyAccountReportScreen.styles';
import { colors } from '../../../../theme';

export function DarSheet({
  visible,
  onClose,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'android' ? 28 : 12) + 16;
  const maxHeight = height - Math.max(insets.top, 8) - 12;
  const scrollMax = Math.max(160, maxHeight - bottomPad - (footer ? 80 : 0));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { maxHeight }]}>
            <ScrollView
              style={{ maxHeight: scrollMax }}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
              bounces={false}
              contentContainerStyle={styles.modalScrollContent}
            >
              {children}
            </ScrollView>
            {footer ? (
              <View style={[styles.modalFooter, { paddingBottom: bottomPad }]}>{footer}</View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}


type BalanceEntryModalProps = {
  open: boolean;
  saving: boolean;
  mode: EntryMode;
  midLabel: string;
  amount: string;
  remark: string;
  image: BalanceImagePart | null;
  onChangeAmount: (v: string) => void;
  onChangeRemark: (v: string) => void;
  onPickImage: () => void;
  onClose: () => void;
  onSave: () => void;
};

export function BalanceEntryModal({
  open,
  saving,
  mode,
  midLabel,
  amount,
  remark,
  image,
  onChangeAmount,
  onChangeRemark,
  onPickImage,
  onClose,
  onSave,
}: BalanceEntryModalProps) {
  return (
    <DarSheet
      visible={open}
      onClose={() => !saving && onClose()}
      footer={
        <View style={styles.modalActions}>
          <TouchableOpacity style={[styles.ghostBtn, styles.flex1]} disabled={saving} onPress={onClose}>
            <Text style={styles.ghostBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, styles.flex1, saving && { opacity: 0.6 }]}
            disabled={saving}
            onPress={onSave}
          >
            <Text style={styles.primaryBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
          </TouchableOpacity>
        </View>
      }
    >
      <Text style={styles.modalTitle}>
        {mode === 'correct' ? 'Correct balance' : mode === 'open' ? 'Opening balance' : 'Closing balance'}
      </Text>
      <Text style={styles.modalSub}>{midLabel}</Text>
      <Text style={styles.label}>Amount *</Text>
      <TextInput
        style={styles.input}
        value={amount}
        onChangeText={onChangeAmount}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={colors.muted}
      />
      <Text style={styles.label}>Remark {mode === 'correct' ? '*' : '(optional)'}</Text>
      <TextInput
        style={styles.input}
        value={remark}
        onChangeText={onChangeRemark}
        placeholder="Note"
        placeholderTextColor={colors.muted}
      />
      <TouchableOpacity style={styles.ghostBtn} onPress={onPickImage}>
        <Text style={styles.ghostBtnText}>
          {image ? `Image: ${image.name}` : 'Attach screenshot (optional)'}
        </Text>
      </TouchableOpacity>
    </DarSheet>
  );
}

type BankFormModalProps = {
  open: boolean;
  saving: boolean;
  form: BankFormState;
  setForm: React.Dispatch<React.SetStateAction<BankFormState>>;
  onClose: () => void;
  onSave: () => void;
};

export function BankFormModal({ open, saving, form, setForm, onClose, onSave }: BankFormModalProps) {
  return (
    <DarSheet
      visible={open}
      onClose={() => !saving && onClose()}
      footer={
        <View style={styles.modalActions}>
          <TouchableOpacity style={[styles.ghostBtn, styles.flex1]} disabled={saving} onPress={onClose}>
            <Text style={styles.ghostBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, styles.flex1, saving && { opacity: 0.6 }]}
            disabled={saving}
            onPress={onSave}
          >
            <Text style={styles.primaryBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
          </TouchableOpacity>
        </View>
      }
    >
            <Text style={styles.modalTitle}>{form._id ? 'Edit bank' : 'Add bank'}</Text>
            <Text style={styles.label}>Bank name *</Text>
            <TextInput
              style={styles.input}
              value={form.bankName}
              onChangeText={(v) => setForm((c) => ({ ...c, bankName: v }))}
              placeholderTextColor={colors.muted}
            />
            <Text style={styles.label}>Account holder *</Text>
            <TextInput
              style={styles.input}
              value={form.accountHolderName}
              onChangeText={(v) => setForm((c) => ({ ...c, accountHolderName: v }))}
              placeholderTextColor={colors.muted}
            />
            <Text style={styles.label}>Account number *</Text>
            <TextInput
              style={styles.input}
              value={form.accountNumber}
              onChangeText={(v) => setForm((c) => ({ ...c, accountNumber: v }))}
              keyboardType="number-pad"
              placeholderTextColor={colors.muted}
            />
            <Text style={styles.label}>IFSC *</Text>
            <TextInput
              style={styles.input}
              value={form.ifscCode}
              autoCapitalize="characters"
              onChangeText={(v) => setForm((c) => ({ ...c, ifscCode: v }))}
              placeholderTextColor={colors.muted}
            />
            <Text style={styles.label}>Display name</Text>
            <TextInput
              style={styles.input}
              value={form.displayName}
              onChangeText={(v) => setForm((c) => ({ ...c, displayName: v }))}
              placeholderTextColor={colors.muted}
            />
            <Text style={styles.label}>Account type</Text>
            <View style={styles.rowActions}>
              {ACCOUNT_TYPES.map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[styles.smallBtn, form.accountType === type && styles.smallBtnPrimary]}
                  onPress={() => setForm((c) => ({ ...c, accountType: type }))}
                >
                  <Text style={form.accountType === type ? styles.smallBtnPrimaryText : styles.smallBtnText}>
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
    </DarSheet>
  );
}

type MidFormModalProps = {
  open: boolean;
  saving: boolean;
  form: MidFormState;
  setForm: React.Dispatch<React.SetStateAction<MidFormState>>;
  bankChoices: BankAccount[];
  pickBankOpen: boolean;
  setPickBankOpen: (v: boolean) => void;
  onClose: () => void;
  onSave: () => void;
};

export function MidFormModal({
  open,
  saving,
  form,
  setForm,
  bankChoices,
  pickBankOpen,
  setPickBankOpen,
  onClose,
  onSave,
}: MidFormModalProps) {
  return (
    <>
      <DarSheet
        visible={open}
        onClose={() => !saving && onClose()}
        footer={
          <View style={styles.modalActions}>
            <TouchableOpacity style={[styles.ghostBtn, styles.flex1]} disabled={saving} onPress={onClose}>
              <Text style={styles.ghostBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, styles.flex1, saving && { opacity: 0.6 }]}
              disabled={saving}
              onPress={onSave}
            >
              <Text style={styles.primaryBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
        }
      >
              <Text style={styles.modalTitle}>{form._id ? 'Edit MID' : 'Add MID'}</Text>
              {!form._id ? (
                <>
                  <Text style={styles.label}>MID *</Text>
                  <TextInput
                    style={styles.input}
                    value={form.mid}
                    onChangeText={(v) => setForm((c) => ({ ...c, mid: v }))}
                    placeholderTextColor={colors.muted}
                  />
                </>
              ) : null}
              <Text style={styles.label}>Display name</Text>
              <TextInput
                style={styles.input}
                value={form.displayName}
                onChangeText={(v) => setForm((c) => ({ ...c, displayName: v }))}
                placeholderTextColor={colors.muted}
              />
              <Text style={styles.label}>Phone</Text>
              <TextInput
                style={styles.input}
                value={form.phoneNumber}
                onChangeText={(v) => setForm((c) => ({ ...c, phoneNumber: v }))}
                keyboardType="phone-pad"
                placeholderTextColor={colors.muted}
              />
              <Text style={styles.label}>UPI</Text>
              <TextInput
                style={styles.input}
                value={form.upiId}
                onChangeText={(v) => setForm((c) => ({ ...c, upiId: v }))}
                autoCapitalize="none"
                placeholderTextColor={colors.muted}
              />
              <Text style={styles.label}>Bank account *</Text>
              <TouchableOpacity style={styles.pickerRow} onPress={() => setPickBankOpen(true)}>
                <Text style={form.bankAccountId ? styles.pickerText : styles.pickerMuted}>
                  {form.bankAccountId
                    ? bankOptionLabel(
                        bankChoices.find((b) => b._id === form.bankAccountId) || {
                          _id: form.bankAccountId,
                          bankName: form.bankAccountId,
                          accountHolderName: '',
                          accountNumber: '',
                          ifscCode: '',
                          accountType: '',
                          displayName: form.bankAccountId,
                          status: 'active',
                        },
                      )
                    : 'Select bank'}
                </Text>
              </TouchableOpacity>

              <Text style={[styles.label, styles.chargeSectionLabel]}>GST</Text>
              <View style={styles.rowActions}>
                <TouchableOpacity
                  style={[styles.smallBtn, !form.gstApplicable && styles.smallBtnPrimary]}
                  onPress={() => setForm((c) => ({ ...c, gstApplicable: false }))}
                >
                  <Text style={!form.gstApplicable ? styles.smallBtnPrimaryText : styles.smallBtnText}>Off</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.smallBtn, form.gstApplicable && styles.smallBtnPrimary]}
                  onPress={() => setForm((c) => ({ ...c, gstApplicable: true, gstPercentage: c.gstPercentage || '18' }))}
                >
                  <Text style={form.gstApplicable ? styles.smallBtnPrimaryText : styles.smallBtnText}>On</Text>
                </TouchableOpacity>
                {form.gstApplicable ? (
                  <TextInput
                    style={[styles.input, styles.chargePercentInput]}
                    value={form.gstPercentage}
                    onChangeText={(v) => setForm((c) => ({ ...c, gstPercentage: v.replace(/[^\d.]/g, '') }))}
                    keyboardType="decimal-pad"
                    placeholder="%"
                    placeholderTextColor={colors.muted}
                  />
                ) : null}
              </View>

              <Text style={[styles.label, styles.chargeSectionLabel]}>Commission</Text>
              <View style={styles.rowActions}>
                <TouchableOpacity
                  style={[styles.smallBtn, !form.commissionApplicable && styles.smallBtnPrimary]}
                  onPress={() => setForm((c) => ({ ...c, commissionApplicable: false }))}
                >
                  <Text style={!form.commissionApplicable ? styles.smallBtnPrimaryText : styles.smallBtnText}>
                    Off
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.smallBtn, form.commissionApplicable && styles.smallBtnPrimary]}
                  onPress={() => setForm((c) => ({ ...c, commissionApplicable: true }))}
                >
                  <Text style={form.commissionApplicable ? styles.smallBtnPrimaryText : styles.smallBtnText}>
                    On
                  </Text>
                </TouchableOpacity>
                {form.commissionApplicable ? (
                  <TextInput
                    style={[styles.input, styles.chargePercentInput]}
                    value={form.commissionPercentage}
                    onChangeText={(v) => setForm((c) => ({ ...c, commissionPercentage: v.replace(/[^\d.]/g, '') }))}
                    keyboardType="decimal-pad"
                    placeholder="%"
                    placeholderTextColor={colors.muted}
                  />
                ) : null}
              </View>
      </DarSheet>

      <DarSheet
        visible={pickBankOpen}
        onClose={() => setPickBankOpen(false)}
        footer={
          <TouchableOpacity style={styles.ghostBtn} onPress={() => setPickBankOpen(false)}>
            <Text style={styles.ghostBtnText}>Close</Text>
          </TouchableOpacity>
        }
      >
        <Text style={styles.modalTitle}>Select bank</Text>
        {bankChoices.map((bank) => (
          <TouchableOpacity
            key={bank._id}
            style={styles.optionItem}
            onPress={() => {
              setForm((c) => ({ ...c, bankAccountId: bank._id }));
              setPickBankOpen(false);
            }}
          >
            <Text style={styles.optionText}>{bankOptionLabel(bank)}</Text>
          </TouchableOpacity>
        ))}
      </DarSheet>
    </>
  );
}

type AllotFormModalProps = {
  open: boolean;
  saving: boolean;
  assignMode: 'allot' | 'reassign';
  form: AssignFormState;
  setForm: React.Dispatch<React.SetStateAction<AssignFormState>>;
  activeMids: MidRecord[];
  subAdmins: SubAdminOption[];
  pickMidOpen: boolean;
  setPickMidOpen: (v: boolean) => void;
  pickSubOpen: boolean;
  setPickSubOpen: (v: boolean) => void;
  onClose: () => void;
  onSave: () => void;
};

export function AllotFormModal({
  open,
  saving,
  assignMode,
  form,
  setForm,
  activeMids,
  subAdmins,
  pickMidOpen,
  setPickMidOpen,
  pickSubOpen,
  setPickSubOpen,
  onClose,
  onSave,
}: AllotFormModalProps) {
  return (
    <>
      <DarSheet
        visible={open}
        onClose={() => !saving && onClose()}
        footer={
          <View style={styles.modalActions}>
            <TouchableOpacity style={[styles.ghostBtn, styles.flex1]} disabled={saving} onPress={onClose}>
              <Text style={styles.ghostBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, styles.flex1, saving && { opacity: 0.6 }]}
              disabled={saving}
              onPress={onSave}
            >
              <Text style={styles.primaryBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
        }
      >
              <Text style={styles.modalTitle}>
                {assignMode === 'reassign' ? 'Reassign MID' : 'Allot MID'}
              </Text>
              <Text style={styles.label}>MID *</Text>
              {assignMode === 'allot' ? (
                <TouchableOpacity style={styles.pickerRow} onPress={() => setPickMidOpen(true)}>
                  <Text style={form.midId ? styles.pickerText : styles.pickerMuted}>
                    {form.midLabel || 'Select MID'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text style={[styles.input, { paddingTop: 12 }]}>{form.midLabel}</Text>
              )}
              <Text style={styles.label}>Sub-admin *</Text>
              <TouchableOpacity style={styles.pickerRow} onPress={() => setPickSubOpen(true)}>
                <Text style={form.subAdminId ? styles.pickerText : styles.pickerMuted}>
                  {form.subAdminLabel || 'Select sub-admin'}
                </Text>
              </TouchableOpacity>
              <Text style={styles.label}>Remark</Text>
              <TextInput
                style={styles.input}
                value={form.remark}
                onChangeText={(v) => setForm((c) => ({ ...c, remark: v }))}
                placeholderTextColor={colors.muted}
              />
      </DarSheet>

      <DarSheet
        visible={pickMidOpen}
        onClose={() => setPickMidOpen(false)}
        footer={
          <TouchableOpacity style={styles.ghostBtn} onPress={() => setPickMidOpen(false)}>
            <Text style={styles.ghostBtnText}>Close</Text>
          </TouchableOpacity>
        }
      >
        <Text style={styles.modalTitle}>Select MID</Text>
        {activeMids.map((mid) => (
          <TouchableOpacity
            key={mid._id}
            style={styles.optionItem}
            onPress={() => {
              setForm((c) => ({
                ...c,
                midId: mid._id,
                midLabel: [mid.mid, mid.displayName, mid.upiId].filter(Boolean).join(' · '),
              }));
              setPickMidOpen(false);
            }}
          >
            <Text style={styles.optionText}>
              {[mid.mid, mid.displayName].filter(Boolean).join(' · ')}
            </Text>
          </TouchableOpacity>
        ))}
      </DarSheet>

      <DarSheet
        visible={pickSubOpen}
        onClose={() => setPickSubOpen(false)}
        footer={
          <TouchableOpacity style={styles.ghostBtn} onPress={() => setPickSubOpen(false)}>
            <Text style={styles.ghostBtnText}>Close</Text>
          </TouchableOpacity>
        }
      >
        <Text style={styles.modalTitle}>Select sub-admin</Text>
        {subAdmins.map((sub) => (
          <TouchableOpacity
            key={sub.id}
            style={styles.optionItem}
            onPress={() => {
              setForm((c) => ({
                ...c,
                subAdminId: sub.id,
                subAdminLabel: sub.label,
              }));
              setPickSubOpen(false);
            }}
          >
            <Text style={styles.optionText}>{sub.label}</Text>
          </TouchableOpacity>
        ))}
      </DarSheet>
    </>
  );
}

type PaymentRequestModalProps = {
  open: boolean;
  saving: boolean;
  form: PaymentRequestFormState;
  setForm: React.Dispatch<React.SetStateAction<PaymentRequestFormState>>;
  image: BalanceImagePart | null;
  onPickImage: () => void;
  onClose: () => void;
  onSave: () => void;
};

/** Create-payment-request sheet — type/category/instrument + payment note + proof (mirrors desktop dialog). */
export function PaymentRequestModal({
  open,
  saving,
  form,
  setForm,
  image,
  onPickImage,
  onClose,
  onSave,
}: PaymentRequestModalProps) {
  const [pickCategoryOpen, setPickCategoryOpen] = useState(false);

  return (
    <>
      <DarSheet
        visible={open}
        onClose={() => !saving && onClose()}
        footer={
          <View style={styles.modalActions}>
            <TouchableOpacity style={[styles.ghostBtn, styles.flex1]} disabled={saving} onPress={onClose}>
              <Text style={styles.ghostBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, styles.flex1, saving && { opacity: 0.6 }]}
              disabled={saving}
              onPress={onSave}
            >
              <Text style={styles.primaryBtnText}>{saving ? 'Submitting…' : 'Create request'}</Text>
            </TouchableOpacity>
          </View>
        }
      >
        <Text style={styles.modalTitle}>Create payment request</Text>
        <Text style={styles.modalSub}>{form.midLabel || form.midId}</Text>

        <Text style={styles.label}>Type *</Text>
        <View style={styles.rowActions}>
          {PAYMENT_ENTRY_TYPE_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option}
              style={[styles.smallBtn, form.type === option && styles.smallBtnPrimary]}
              onPress={() => setForm((c) => ({ ...c, type: option }))}
            >
              <Text style={form.type === option ? styles.smallBtnPrimaryText : styles.smallBtnText}>
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Category</Text>
        <TouchableOpacity style={styles.pickerRow} onPress={() => setPickCategoryOpen(true)}>
          <Text style={form.category ? styles.pickerText : styles.pickerMuted}>
            {form.category ? categoryLabel(form.category) : 'Select category'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.label}>Instrument</Text>
        <TextInput
          style={styles.input}
          value={form.instrument}
          onChangeText={(v) => setForm((c) => ({ ...c, instrument: v }))}
          placeholder='e.g. "HDFC 4321"'
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Payee name</Text>
        <TextInput
          style={styles.input}
          value={form.payeeName}
          onChangeText={(v) => setForm((c) => ({ ...c, payeeName: v }))}
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Amount</Text>
        <TextInput
          style={styles.input}
          value={form.amount}
          onChangeText={(v) => setForm((c) => ({ ...c, amount: v }))}
          keyboardType="decimal-pad"
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Account number</Text>
        <TextInput
          style={styles.input}
          value={form.accountNumber}
          onChangeText={(v) => setForm((c) => ({ ...c, accountNumber: v }))}
          keyboardType="number-pad"
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>IFSC</Text>
        <TextInput
          style={styles.input}
          value={form.ifscCode}
          autoCapitalize="characters"
          onChangeText={(v) => setForm((c) => ({ ...c, ifscCode: v.toUpperCase() }))}
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>UPI ID</Text>
        <TextInput
          style={styles.input}
          value={form.upiId}
          autoCapitalize="none"
          onChangeText={(v) => setForm((c) => ({ ...c, upiId: v }))}
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>UTR</Text>
        <TextInput
          style={styles.input}
          value={form.utr}
          onChangeText={(v) => setForm((c) => ({ ...c, utr: v }))}
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Txn date</Text>
        <TextInput
          style={styles.input}
          value={form.txnDate}
          onChangeText={(v) => setForm((c) => ({ ...c, txnDate: v }))}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Withdrawal ID (optional)</Text>
        <TextInput
          style={styles.input}
          value={form.withdrawalId}
          onChangeText={(v) => setForm((c) => ({ ...c, withdrawalId: v }))}
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Note text</Text>
        <TextInput
          style={styles.input}
          value={form.text}
          onChangeText={(v) => setForm((c) => ({ ...c, text: v }))}
          placeholder="Optional free-text note from the payment"
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>Remark</Text>
        <TextInput
          style={styles.input}
          value={form.remark}
          onChangeText={(v) => setForm((c) => ({ ...c, remark: v }))}
          placeholder="Optional remark"
          placeholderTextColor={colors.muted}
        />

        <TouchableOpacity style={styles.ghostBtn} onPress={onPickImage}>
          <Text style={styles.ghostBtnText}>
            {image ? `Image: ${image.name}` : 'Attach screenshot (optional)'}
          </Text>
        </TouchableOpacity>
      </DarSheet>

      <DarSheet
        visible={pickCategoryOpen}
        onClose={() => setPickCategoryOpen(false)}
        footer={
          <TouchableOpacity style={styles.ghostBtn} onPress={() => setPickCategoryOpen(false)}>
            <Text style={styles.ghostBtnText}>Close</Text>
          </TouchableOpacity>
        }
      >
        <Text style={styles.modalTitle}>Select category</Text>
        {PAYMENT_ENTRY_CATEGORY_OPTIONS.map((option) => (
          <TouchableOpacity
            key={option}
            style={styles.optionItem}
            onPress={() => {
              setForm((c) => ({ ...c, category: option }));
              setPickCategoryOpen(false);
            }}
          >
            <Text style={styles.optionText}>{categoryLabel(option)}</Text>
          </TouchableOpacity>
        ))}
      </DarSheet>
    </>
  );
}
