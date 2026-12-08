/**
 * Withdrawal — mobile port of desktop WithdrawalPage (route /withdrawal).
 *
 * The screen owns only composition. Data loading, filters, permissions, and
 * action workflows live in useWithdrawalScreen.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { sanitizeGtelPhone } from '@astro/shared';
import {
  resolveWithdrawalReportUserId,
  showWithdrawalMidReport,
} from '@astro/shared/depositWithdrawalReport';

import type { WithdrawalBifurcationParams } from '../features/withdrawal/bifurcationTypes';
import { RowDetailSheet, type SheetField } from './dashboards/details/RowDetailSheet';
import { SheetDownloadOtpModal } from '../components/SheetDownloadOtpModal';
import { ResponsiveTable } from '../dashboards/ui/ResponsiveTable';
import { getStoredUser } from '../lib/webShim';
import { colors } from '../theme';
import {
  canShowGtelC2c,
  GtelClick2CallModal,
  type GtelC2cTarget,
} from '../components/GtelClick2CallModal';
import {
  DepositWithdrawalMidModal,
  TotalBeneListModal,
  WithdrawalCardFooter,
  WithdrawalModals,
  WithdrawalToolbar,
  display,
  fmtAmount,
  isRedFlag,
  sendToBankName,
  statusBadgeBg,
  type Rec,
  useWithdrawalScreen,
  withdrawalStyles as styles,
} from '../features/withdrawal';


const COPYABLE_COLUMN_KEYS = new Set(['sendToBank', 'bank', 'accountNo', 'ifsc']);

function rawCopyValue(row: Rec, key: string): string {
  if (key === 'sendToBank') return sendToBankName(row);
  if (key === 'bank') return String(row.userBankName ?? row.bankName ?? '').trim();
  if (key === 'accountNo') return String(row.accountNo ?? row.accountNumber ?? '').trim();
  if (key === 'ifsc') return String(row.ifscCode ?? row.ifsc ?? '').trim();
  return '';
}

function buildWithdrawalSheetFields(
  selected: Rec | null,
  columns: Array<{
    key: string;
    label: string;
    render: (row: Rec, index: number) => string;
    color?: (row: Rec) => string | undefined;
  }>,
): SheetField[] {
  if (!selected) return [];
  const fields: SheetField[] = [];
  for (const column of columns) {
    const copyable = COPYABLE_COLUMN_KEYS.has(column.key);
    fields.push({
      label: column.label,
      value: column.render(selected, 0),
      color: column.color?.(selected),
      copyable,
      copyValue: copyable ? rawCopyValue(selected, column.key) : undefined,
    });
    if (column.key === 'ifsc') {
      const upi = String(selected.upiId ?? '').trim();
      fields.push({
        label: 'UPI Id',
        value: display(upi),
        copyable: true,
        copyValue: upi,
      });
    }
  }
  return fields;
}

export function WithdrawalScreen() {
  const model = useWithdrawalScreen();
  const navigation = useNavigation<{
    navigate: (name: '/withdrawal-bifurcation', params?: WithdrawalBifurcationParams) => void;
  }>();
  const admin = useMemo(() => getStoredUser<Record<string, unknown>>(), []);
  const canShowC2c = canShowGtelC2c(admin);
  const [c2cTarget, setC2cTarget] = useState<GtelC2cTarget | null>(null);

  const openC2cCall = useCallback((row: Rec) => {
    const mobile = String(row.userMobile ?? row.mobile ?? '');
    if (!sanitizeGtelPhone(mobile)) return;
    setC2cTarget({
      phoneNumber: mobile,
      userId: String(row.dp_id || row.userId || ''),
      userName: String(row.accountHolderName ?? row.userName ?? ''),
      appName: String(row.clientName || ''),
      source: 'Manual',
    });
  }, []);

  const {
    rows,
    summary,
    loading,
    msg,
    perms,
    columns,
    selected,
    setSelected,
    sheetActions,
    openMidReport,
    midReportRow,
    midReportOpen,
    setMidReportRow,
    setMidReportOpen,
    catalogMids,
    validationRow,
    setValidationRow,
    bulkManualOpen,
    setBulkManualOpen,
    actionBusy,
    bulkIds,
    gateways,
    gateway,
    setGateway,
    mids,
    mid,
    setMid,
    modalErr,
    setModalErr,
    doBulkManual,
    addBeneRow,
    addBeneBusy,
    setAddBeneRow,
    addBeneSelected,
    setAddBeneSelected,
    addBeneSearch,
    setAddBeneSearch,
    availableBanks,
    beneAccOptions,
    selectedBeneficiaryAccounts,
    draftBeneficiaryAccounts,
    setDraftBeneficiaryAccounts,
    benePendingOpen,
    toggleBenePendingPanel,
    applyBenePendingPanel,
    totalBeneListOpen,
    setTotalBeneListOpen,
    addBeneExisting,
    submitAddBene,
    beneOpen,
    setBeneOpen,
    beneBusy,
    beneInput,
    setBeneInput,
    beneBanks,
    setBeneBanks,
    saveBeneBanks,
    approveTarget,
    setApproveTarget,
    provider,
    setProvider,
    doBulk,
    doStatusUpdate,
    qrRow,
    setQrRow,
    qrQuery,
    qrPayUrl,
    qrRef,
    openUpiApp,
    downloadQr,
    gatewayOptions,
    statusModal,
    setStatusModal,
    remark,
    setRemark,
    toolsOpen,
    setToolsOpen,
    sortChecked,
    setSortChecked,
    redFlagOnly,
    setRedFlagOnly,
    uniqueOnly,
    setUniqueOnly,
    bankAmtDraft,
    setBankAmtDraft,
    bankAmt,
    setBankAmt,
    midFilter,
    setMidFilter,
    midFilterOpen,
    setMidFilterOpen,
    openBeneModal,
    downloadData,
    downloadPayok,
    downloadYesBank,
    draftStart,
    draftEnd,
    setDraftStart,
    setDraftEnd,
    setStartDate,
    setEndDate,
    applyAllData,
    clearDates,
    clearAllFilters,
    setPage,
    pageSize,
    setPageSize,
    searchField,
    setSearchField,
    searchDraft,
    setSearchDraft,
    setApplied,
    status,
    setStatus,
    requestSheetDownload,
    bulkMode,
    bulkSel,
    setBulkSel,
    clearBulk,
    setBulkMode,
    confirmBulk,
    openBotReport,
    openAddBene,
    doCheck,
    setDelayReason,
    txnIdOf,
    totalPages,
    page,
    sheetOtp,
    setSheetOtp,
    sheetAfterOtp,
    refresh,
  } = model;

  const renderWithdrawalMidIcon = useCallback(
    (row: Rec) => {
      const flagged = isRedFlag(row);
      const reportUserId = resolveWithdrawalReportUserId(row);
      const showMid =
        Boolean(reportUserId) && showWithdrawalMidReport(String(row.status || ''));
      if (!flagged && !showMid) return null;
      return (
        <View style={styles.titleSuffixRow}>
          {flagged ? (
            <View style={styles.redFlagBadge} accessibilityLabel="Red flag">
              <MaterialCommunityIcons name="flag" size={14} color="#fff" />
              <Text style={styles.redFlagBadgeText}>FLAG</Text>
            </View>
          ) : null}
          {showMid ? (
            <TouchableOpacity
              accessibilityLabel="Choose MID for Withdrawal"
              onPress={() => openMidReport(row)}
              style={styles.midReportBtn}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <MaterialCommunityIcons name="chart-box-outline" size={15} color="#ff9f0a" />
            </TouchableOpacity>
          ) : null}
        </View>
      );
    },
    [openMidReport],
  );

  const listHeader = (
    <>
      <Text style={styles.title}>Refund</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.summaryRow}>
        <View style={styles.summaryChip}>
          <Text style={styles.summaryChipLabel}>Total User</Text>
          <Text style={styles.summaryChipValue}>{model.totalUsers}</Text>
        </View>
        {summary.map((item) => (
          <View key={item.label} style={styles.summaryChip}>
            <Text style={styles.summaryChipLabel}>{item.label}</Text>
            <Text style={styles.summaryChipValue}>
              {item.count} · ₹{fmtAmount(item.amount)}
            </Text>
          </View>
        ))}
      </ScrollView>

      <WithdrawalToolbar
        toolsOpen={toolsOpen}
        setToolsOpen={setToolsOpen}
        sortChecked={sortChecked}
        setSortChecked={setSortChecked}
        redFlagOnly={redFlagOnly}
        setRedFlagOnly={setRedFlagOnly}
        uniqueOnly={uniqueOnly}
        setUniqueOnly={setUniqueOnly}
        bankAmtDraft={bankAmtDraft}
        setBankAmtDraft={setBankAmtDraft}
        bankAmt={bankAmt}
        setBankAmt={setBankAmt}
        midFilter={midFilter}
        setMidFilter={setMidFilter}
        midFilterOpen={midFilterOpen}
        setMidFilterOpen={setMidFilterOpen}
        mids={mids}
        canManageBeneficiaries={perms.actions}
        onOpenBeneList={() => void openBeneModal()}
        onOpenTotalBeneList={() => setTotalBeneListOpen(true)}
        beneAccOptions={beneAccOptions}
        selectedBeneficiaryAccounts={selectedBeneficiaryAccounts}
        draftBeneficiaryAccounts={draftBeneficiaryAccounts}
        setDraftBeneficiaryAccounts={setDraftBeneficiaryAccounts}
        benePendingOpen={benePendingOpen}
        toggleBenePendingPanel={toggleBenePendingPanel}
        applyBenePendingPanel={applyBenePendingPanel}
        canDownload={perms.download}
        canSeeBifurcation={perms.bifurcation}
        onOpenBifurcation={() => {
          setStartDate(draftStart);
          setEndDate(draftEnd);
          navigation.navigate('/withdrawal-bifurcation', {
            startDate: draftStart,
            endDate: draftEnd,
          });
        }}
        requestSheetDownload={requestSheetDownload}
        downloadData={downloadData}
        downloadPayok={downloadPayok}
        downloadYesBank={downloadYesBank}
        draftStart={draftStart}
        draftEnd={draftEnd}
        loading={loading}
        setDraftStart={setDraftStart}
        setDraftEnd={setDraftEnd}
        setStartDate={setStartDate}
        setEndDate={setEndDate}
        applyAllData={applyAllData}
        clearDates={clearDates}
        clearAllFilters={clearAllFilters}
        setPage={setPage}
        pageSize={pageSize}
        setPageSize={setPageSize}
        searchField={searchField}
        setSearchField={setSearchField}
        searchDraft={searchDraft}
        setSearchDraft={setSearchDraft}
        setApplied={setApplied}
        status={status}
        setStatus={setStatus}
        msg={msg}
        canManageActions={perms.actions}
        bulkMode={bulkMode}
        bulkIds={bulkIds}
        bulkSel={bulkSel}
        clearBulk={clearBulk}
        setBulkMode={setBulkMode}
        confirmBulk={confirmBulk}
        setModalErr={setModalErr}
        setBulkManualOpen={setBulkManualOpen}
      />
    </>
  );

  const listFooter = (
    <View style={styles.pagerRow}>
      <TouchableOpacity
        style={[styles.pagerBtn, (page <= 1 || loading) && styles.pagerBtnDisabled]}
        disabled={page <= 1 || loading}
        onPress={() => setPage((value) => Math.max(1, value - 1))}
      >
        <Text style={styles.pagerBtnText}>‹ Prev</Text>
      </TouchableOpacity>
      <Text style={styles.pagerText}>
        Page {page} / {totalPages}
      </Text>
      <TouchableOpacity
        style={[styles.pagerBtn, (page >= totalPages || loading) && styles.pagerBtnDisabled]}
        disabled={page >= totalPages || loading}
        onPress={() => setPage((value) => Math.min(totalPages, value + 1))}
      >
        <Text style={styles.pagerBtnText}>Next ›</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <>
      <ResponsiveTable
        virtualized
        forceCards
        previewFieldCount={3}
        style={styles.root}
        contentContainerStyle={styles.content}
        listHeaderComponent={listHeader}
        listFooterComponent={listFooter}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.primary} />
        }
        columns={columns}
        rows={rows}
        renderCardTitleSuffix={renderWithdrawalMidIcon}
        keyFor={(row, index) => String(row._id ?? row.transactionId ?? index)}
        loading={loading}
        emptyMessage="No withdrawals"
        hint={
          bulkMode
            ? 'Tap cards to select/deselect for bulk actions'
            : 'Tap a card for details & actions'
        }
        getCardBadge={(row) => {
          const text = display(row.status);
          return text === '—' ? null : { text, color: statusBadgeBg(row.status) };
        }}
        onRowPress={(row) => {
          if (!bulkMode) {
            setSelected(row);
            return;
          }
          const id = txnIdOf(row);
          if (!id) return;
          setBulkSel((previous) => {
            const next = { ...previous };
            if (next[id]) delete next[id];
            else next[id] = row;
            return next;
          });
        }}
        renderCardFooter={(row) => (
          <WithdrawalCardFooter
            row={row}
            checksDisabled={perms.checksDisabled}
            bulkMode={bulkMode}
            actionBusy={actionBusy}
            addBeneBusy={addBeneBusy}
            canAddBeneficiary={perms.actions}
            canDelay={perms.canDelay}
            canShowC2c={canShowC2c}
            onC2cCall={openC2cCall}
            onBotReport={openBotReport}
            onAddBeneficiary={openAddBene}
            onCheck={doCheck}
            onSetDelayReason={setDelayReason}
          />
        )}
      />

      <RowDetailSheet
        visible={selected !== null}
        title={selected ? display(selected.accountHolderName ?? selected.userName) : ''}
        fields={buildWithdrawalSheetFields(selected, columns)}
        onClose={() => (actionBusy ? undefined : setSelected(null))}
        actions={
          selected
            ? [
                ...(canShowC2c &&
                sanitizeGtelPhone(String(selected.userMobile ?? selected.mobile ?? ''))
                  ? [
                      {
                        label: 'C2C Call',
                        tone: 'primary' as const,
                        onPress: () => {
                          const row = selected;
                          setSelected(null);
                          openC2cCall(row);
                        },
                      },
                    ]
                  : []),
                ...sheetActions(selected),
              ]
            : undefined
        }
        note={actionBusy ? 'Working…' : undefined}
      />

      <GtelClick2CallModal
        target={c2cTarget}
        onClose={() => setC2cTarget(null)}
        canShowMobile={perms.showMobile}
      />

      <DepositWithdrawalMidModal
        open={midReportOpen}
        row={midReportRow}
        catalogMids={catalogMids}
        onClose={() => {
          setMidReportOpen(false);
          setMidReportRow(null);
        }}
      />

      <WithdrawalModals
        validationRow={validationRow}
        setValidationRow={setValidationRow}
        bulkManualOpen={bulkManualOpen}
        setBulkManualOpen={setBulkManualOpen}
        actionBusy={actionBusy}
        bulkIds={bulkIds}
        gateways={gateways}
        gateway={gateway}
        setGateway={setGateway}
        mids={mids}
        mid={mid}
        setMid={setMid}
        modalErr={modalErr}
        setModalErr={setModalErr}
        doBulkManual={doBulkManual}
        addBeneRow={addBeneRow}
        addBeneBusy={addBeneBusy}
        setAddBeneRow={setAddBeneRow}
        addBeneSelected={addBeneSelected}
        setAddBeneSelected={setAddBeneSelected}
        addBeneSearch={addBeneSearch}
        setAddBeneSearch={setAddBeneSearch}
        availableBanks={availableBanks}
        addBeneExisting={addBeneExisting}
        submitAddBene={submitAddBene}
        beneOpen={beneOpen}
        setBeneOpen={setBeneOpen}
        beneBusy={beneBusy}
        beneInput={beneInput}
        setBeneInput={setBeneInput}
        beneBanks={beneBanks}
        setBeneBanks={setBeneBanks}
        saveBeneBanks={saveBeneBanks}
        approveTarget={approveTarget}
        setApproveTarget={setApproveTarget}
        provider={provider}
        setProvider={setProvider}
        doBulk={doBulk}
        doStatusUpdate={doStatusUpdate}
        qrRow={qrRow}
        setQrRow={setQrRow}
        qrUrl={qrPayUrl}
        qrRef={qrRef}
        openUpiApp={openUpiApp}
        downloadQr={downloadQr}
        gatewayOptions={gatewayOptions}
        statusModal={statusModal}
        setStatusModal={setStatusModal}
        remark={remark}
        setRemark={setRemark}
      />

      <TotalBeneListModal
        open={totalBeneListOpen}
        onClose={() => setTotalBeneListOpen(false)}
      />

      <SheetDownloadOtpModal
        visible={sheetOtp.open}
        filter={sheetOtp.filter}
        onClose={() => setSheetOtp((value) => ({ ...value, open: false }))}
        onVerified={() => sheetAfterOtp.current?.()}
      />
    </>
  );
}
