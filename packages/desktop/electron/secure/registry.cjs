/**
 * Named API action registry — MAIN PROCESS ONLY.
 * Renderer never sees these paths or the API base URL.
 *
 * encryptRequest: wrap body as { token: encrypt(payload) }
 * decryptResponse: decrypt response.data.data
 */
module.exports = {
  // Auth (existing)
  'auth.sendOtp': {
    method: 'POST',
    path: '/SubAdmin/send-otp',
    encryptRequest: true,
    decryptResponse: false,
  },
  'auth.verifyOtp': {
    method: 'POST',
    path: '/SubAdmin/verify-otp',
    encryptRequest: true,
    decryptResponse: true,
  },
  'auth.getResponsibility': {
    method: 'POST',
    path: '/SubAdmin/get-responsibility',
    encryptRequest: true,
    decryptResponse: true,
  },
  'auth.getAddress': {
    method: 'POST',
    path: '/transaction/getAddress',
    encryptRequest: true,
    decryptResponse: true,
  },
  'auth.checkTokenBlacklisted': {
    method: 'POST',
    path: '/SubAdmin/check-token-blacklisted',
    encryptRequest: false,
    decryptResponse: false,
  },
  'auth.getAllBlockedUserIds': {
    method: 'POST',
    path: '/SubAdmin/get-all-blockedUserId',
    encryptRequest: false,
    decryptResponse: false,
  },
  'auth.sosFlag': {
    method: 'POST',
    path: '/SubAdmin/sos-flag',
    encryptRequest: false,
    decryptResponse: false,
  },
  'auth.getSosFlag': {
    method: 'POST',
    path: '/SubAdmin/get-sos-flag',
    encryptRequest: false,
    decryptResponse: false,
  },
  'auth.getAllSosBlocks': {
    method: 'POST',
    path: '/SubAdmin/get-all-sos-blocks',
    encryptRequest: false,
    decryptResponse: false,
  },
  'auth.updateActiveTime': {
    method: 'POST',
    path: '/SubAdmin/update-activeTime-time',
    encryptRequest: false,
    decryptResponse: false,
  },
  'auth.updateInactiveTime': {
    method: 'POST',
    path: '/SubAdmin/update-inactive-time',
    encryptRequest: false,
    decryptResponse: false,
  },
  'auth.inactivityLogoutStatus': {
    method: 'POST',
    path: '/SubAdmin/inactivity-logout-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'auth.updateFcmToken': {
    method: 'POST',
    path: '/SubAdmin/update-fcm-token',
    encryptRequest: true,
    decryptResponse: true,
  },

  // House Games
  'houseGames.transactions': {
    method: 'POST',
    path: '/Ludo/admin/transactions',
    encryptRequest: true,
    decryptResponse: true,
  },
  'houseGames.updateBetStatus': {
    method: 'POST',
    path: '/Ludo/admin/update-bet-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'houseGames.updateWiningPoint': {
    method: 'POST',
    path: '/Ludo/admin/update-wining-point',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Caller Responsibility
  'caller.depositByEmpcodeOffice': {
    method: 'POST',
    path: '/SubAdmin/deposit-by-empcode-office',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.subadminsByRole': {
    method: 'POST',
    path: '/SubAdmin/subadmins-by-role',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.activeUsersFromCalls': {
    method: 'POST',
    path: '/SubAdmin/active-users-from-calls',
    encryptRequest: false,
    decryptResponse: true,
  },
  /** Caller Responsibility — Active Customer (By Bots); payload.bots[].users */
  'caller.activeUsersFromCallsByAutomationBot': {
    method: 'POST',
    path: '/SubAdmin/active-users-from-calls-by-automation-bot',
    encryptRequest: false,
    decryptResponse: true,
  },
  /** Caller Responsibility — Automation Bot Calls Summary (dates as DD/MM/YYYY) */
  'caller.automationBotCallsSummary': {
    method: 'POST',
    path: '/SubAdmin/automation-bot-calls-summary',
    encryptRequest: false,
    decryptResponse: true,
  },
  /** Caller Responsibility — Automation Bot Calls list (filter.reason + dates) */
  'caller.getAutomationBotCalls': {
    method: 'POST',
    path: '/SubAdmin/get-automation-bot-calls',
    encryptRequest: false,
    decryptResponse: true,
  },
  /** Caller Responsibility — Automation Bot Calls status counts */
  'caller.automationBotCallsCounts': {
    method: 'POST',
    path: '/SubAdmin/automation-bot-calls-counts',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Caller Responsibility — single automation bot call detail (transcript / recording urls) */
  'caller.getAutomationBotCallById': {
    method: 'GET',
    path: '/SubAdmin/automation-bot-calls/{id}',
    encryptRequest: false,
    decryptResponse: true,
  },
  /**
   * Auth recording stream (audio/mpeg) as base64 — Electron local.
   * Mobile downloads the same path with Bearer via FileSystem.
   */
  'caller.getAutomationBotRecording': {
    type: 'local',
  },
  'caller.withdrawalByEmpcode': {
    method: 'POST',
    path: '/SubAdmin/withdrawal-by-empcode',
    encryptRequest: false,
    decryptResponse: true,
  },
  'caller.uniquePendingDeposits': {
    method: 'POST',
    path: '/transaction/unique-pending-deposits-by-empcode',
    encryptRequest: false,
    decryptResponse: true,
  },
  // Laxmi CallerDepositList — View Deposit (`type: deposit`)
  'caller.approvedDepositsByEmpcode': {
    method: 'POST',
    path: '/transaction/approved-deposits-by-empcode',
    encryptRequest: false,
    decryptResponse: true,
  },
  'caller.callerActiveToday': {
    method: 'POST',
    path: '/SubAdmin/caller-active-today',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.nonPerforming': {
    method: 'POST',
    path: '/SubAdmin/non-performing',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.callerActiveInactive': {
    method: 'POST',
    path: '/SubAdmin/caller-active-inactive',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.activeUsersDepositByEmpcode': {
    method: 'POST',
    path: '/SubAdmin/active-users-deposit-by-empcode',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.byActiveUser': {
    method: 'POST',
    path: '/SubAdmin/withdrawals-by-active-user',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.uploadDiallerData': {
    type: 'local',
  },

  // Player Activity
  'player.wcoStats': {
    method: 'POST',
    path: '/User/wco-user-provider-game-stats',
    encryptRequest: true,
    decryptResponse: true,
  },
  'player.qtechStats': {
    method: 'POST',
    path: '/Qtech/rtp-summary-by-user',
    encryptRequest: false,
    decryptResponse: true,
  },

  // Game Activity
  'game.wcoStats': {
    method: 'POST',
    path: '/User/wco-provider-game-stats',
    encryptRequest: true,
    decryptResponse: true,
  },
  'game.qtechStats': {
    method: 'POST',
    path: '/Qtech/rtp-summary',
    encryptRequest: false,
    decryptResponse: true,
  },
  'game.userStatsByGame': {
    method: 'POST',
    path: '/Qtech/user-stats-by-game',
    encryptRequest: false,
    decryptResponse: true,
  },

  // Call Logs — keep encrypt flags aligned with backend (plain SubAdmin dialer APIs)
  'callLogs.getDialerData': {
    method: 'POST',
    path: '/SubAdmin/get-dialer-data',
    encryptRequest: false,
    decryptResponse: false,
  },
  'callLogs.botStatusSummary': {
    method: 'POST',
    path: '/SubAdmin/bot-call-status-summary',
    encryptRequest: false,
    decryptResponse: false,
  },
  'callLogs.updateCallData': {
    method: 'POST',
    path: '/SubAdmin/update-call-data',
    encryptRequest: false,
    decryptResponse: false,
  },
  'callLogs.addToBotDialer': {
    method: 'POST',
    path: '/SubAdmin/add-to-dialer',
    encryptRequest: false,
    decryptResponse: false,
  },
  /** Log dialer push to admin DB before external ganesha999 call. */
  'callLogs.addDialerData': {
    method: 'POST',
    path: '/SubAdmin/add-dialer-data',
    encryptRequest: false,
    decryptResponse: false,
  },
  /** Dialer Push Data list page (encrypted envelope like other SubAdmin reads). */
  'callLogs.getDialerDatas': {
    method: 'POST',
    path: '/SubAdmin/get-dialer-datas',
    encryptRequest: false,
    decryptResponse: true,
    // Keep full decrypted object — do not collapse to a short `.data` array
    // when campaign-keyed maps + totalCount are also present.
    keepDataEnvelope: true,
  },
  'callLogs.deleteQueuedCalls': {
    method: 'POST',
    path: '/SubAdmin/delete-all-queued-calls',
    encryptRequest: false,
    decryptResponse: false,
  },
  'callLogs.fetchDeleted': {
    method: 'POST',
    path: '/subAdmin/fetch-deleted-call-records',
    encryptRequest: false,
    decryptResponse: false,
  },
  'callLogs.processCall': {
    type: 'local',
  },
  'callLogs.externalDialerBatch': {
    type: 'local',
  },
  'callLogs.externalDialerSingle': {
    type: 'local',
  },

  // Admin LLM Chatbot (admin-panel-domains AdminLlmChat)
  'llmChat.send': {
    method: 'POST',
    path: '/llm-chat/send',
    encryptRequest: true,
    decryptResponse: true,
    timeout: 180000,
  },
  'llmChat.sendVoice': {
    type: 'local',
  },
  'users.getDialerDataByIds': {
    method: 'POST',
    path: '/SubAdmin/get-users-dialer-data-by-ids',
    encryptRequest: true,
    decryptResponse: true,
  },

  // New Registers
  'users.getAll': {
    method: 'POST',
    path: '/User/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Users who can see / use gateway payment options. */
  'users.gatewayEligible': {
    method: 'POST',
    path: '/User/gateway-eligible-users',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** New Registration — Play Store Leads toggle (admin NewRegisterUsers). */
  'users.playstoreGetAll': {
    method: 'POST',
    path: '/playstore-users/get-all',
    encryptRequest: false,
    decryptResponse: true,
  },
  'users.getAllBalance': {
    method: 'POST',
    path: '/User/getAllBalance',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.getAllBonus': {
    method: 'POST',
    path: '/User/getAllBonus',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.registeredUser': {
    method: 'POST',
    path: '/User/registered-user',
    encryptRequest: true,
    decryptResponse: true,
  },
  // State wise Registration (RegisterUserReport — laxminarayan)
  'users.registeredUsersReport': {
    method: 'POST',
    path: '/User/registered-users-report',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Dashboard KPI — Total Registered Users Web Today. */
  'users.webRegisteredUsers': {
    method: 'POST',
    path: '/User/web-registered-users',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.blockUnblock': {
    method: 'POST',
    path: '/User/blockAndUnblockUser',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.sendBlockOtp': {
    method: 'POST',
    path: '/SubAdmin/send-verification-otp',
    // Plain body: { mobile }
    encryptRequest: false,
    decryptResponse: false,
  },
  'users.sendWalletOtp': {
    method: 'POST',
    path: '/User/sendOtp-walletToWallet',
    encryptRequest: false,
    decryptResponse: false,
  },
  'users.verifyBlockOtp': {
    method: 'POST',
    path: '/User/verifyOtp-walletToWallet',
    encryptRequest: false,
    decryptResponse: false,
  },
  'users.appVersions': {
    method: 'POST',
    path: '/User/All-app-version',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.addToDialer': {
    type: 'local',
  },
  // New Registers — comment + call-log (admin-panel-domains NewRegisterUsers)
  'users.addNewRegistrationComment': {
    method: 'POST',
    path: '/User/add-new-registration-comment',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.callLogsForNewRegistration': {
    method: 'POST',
    path: '/User/call-logs-for-new-registration',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Caller Details — laxminarayan update-alternate-mobile
  'users.updateAlternateMobile': {
    method: 'POST',
    path: '/User/update-alternate-mobile',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.coinRemovalUsers': {
    method: 'POST',
    path: '/User/coinRemovalUsers',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.getTransactionHistory': {
    method: 'POST',
    path: '/User/get-transaction-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.create': {
    method: 'POST',
    path: '/User/create-user',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.createSubAdmin': {
    method: 'POST',
    path: '/SubAdmin/create-subadmin',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Register form (Users.tsx handleSubmit) — distinct from create-user modal
  'users.register': {
    method: 'POST',
    path: '/User',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.registerSubAdmin': {
    method: 'POST',
    path: '/SubAdmin',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.setUserEmpCode': {
    method: 'POST',
    path: '/SubAdmin/set-user-empcode',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.updateSubAdminName': {
    method: 'POST',
    path: '/SubAdmin/update-name',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.updateSubAdminRole': {
    method: 'POST',
    path: '/SubAdmin/update-subAdmin-role',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.updateRealName': {
    method: 'POST',
    path: '/SubAdmin/update-real-name',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.appVersion': {
    method: 'POST',
    path: '/User/app-version',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.updatedAppVersion': {
    method: 'POST',
    path: '/User/updated-app-version',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.getGlobalsCount': {
    method: 'POST',
    path: '/User/get-user-globals-count',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.companyContacts': {
    method: 'POST',
    path: '/thirdParty/company-contacts',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.savePerformanceData': {
    method: 'POST',
    path: '/SubAdmin/save-performance-data',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.getActiveUsers': {
    method: 'POST',
    path: '/User/get-active-users',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.getSubAdmins': {
    method: 'POST',
    path: '/SubAdmin/get-all-subadmins',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Reports (ported from laxminarayan_live-admin)
  'reports.subadminCoinReport': {
    method: 'POST',
    path: '/coin/subadmin-report',
    encryptRequest: false,
    decryptResponse: false,
  },
  'reports.addCoin': {
    method: 'POST',
    path: '/SubAdmin/add-coin',
    encryptRequest: true,
    decryptResponse: true,
  },
  'reports.sheetDownloadAudit': {
    method: 'POST',
    path: '/report-download/report-download-audit/get-all',
    encryptRequest: true,
    decryptResponse: true,
  },
  'reports.sheetDownloadAuditCreate': {
    method: 'POST',
    path: '/report-download/report-download-audit',
    encryptRequest: true,
    decryptResponse: true,
  },
  'reports.getAllMidOld': {
    method: 'POST',
    path: '/payinAccounts/getAllMidOld',
    encryptRequest: true,
    decryptResponse: true,
  },
  'reports.checkersData': {
    method: 'POST',
    path: '/transaction/checker-data-all',
    encryptRequest: false,
    decryptResponse: false,
  },
  'reports.allUserLoginLogout': {
    method: 'POST',
    path: '/SubAdmin/logout-login-panel',
    encryptRequest: false,
    decryptResponse: false,
  },
  'reports.automaticLogoutDetails': {
    method: 'GET',
    path: '/SubAdmin/automatic-logout-details',
    encryptRequest: false,
    decryptResponse: false,
  },
  'reports.loginByRole': {
    method: 'POST',
    path: '/SubAdmin/getAllByRole',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Ops / management (ported from laxminarayan_live-admin)
  'ops.socialMediaGetAll': {
    method: 'POST',
    path: '/socialMedia/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.socialMediaCreate': {
    method: 'POST',
    path: '/socialMedia',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.socialMediaUpdate': {
    method: 'POST',
    path: '/socialMedia/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.socialMediaDelete': {
    method: 'POST',
    path: '/socialMedia/delete',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.upiGetAll': {
    method: 'POST',
    path: '/upiLists/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.upiCreate': {
    method: 'POST',
    path: '/upiLists/',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.upiUpdate': {
    method: 'POST',
    path: '/upiLists/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.upiDelete': {
    method: 'POST',
    path: '/upiLists/delete',
    encryptRequest: true,
    decryptResponse: true,
  },
  // UPI Payments page (AllUpiPayment — laxminarayan)
  'upiPayments.notifications': {
    method: 'POST',
    path: '/transaction/getAllUpiPayment',
    encryptRequest: true,
    decryptResponse: true,
  },
  'upiPayments.transactions': {
    method: 'POST',
    path: '/transaction/getAllTransaction',
    encryptRequest: true,
    decryptResponse: true,
  },
  'upiPayments.gateways': {
    method: 'POST',
    path: '/payinAccounts/getPayinGatewayName',
    encryptRequest: true,
    decryptResponse: true,
  },
  'upiPayments.changeAmount': {
    method: 'POST',
    path: '/transaction/upiChangeAmount',
    encryptRequest: true,
    decryptResponse: true,
  },
  'upiPayments.changeMid': {
    method: 'POST',
    path: '/transaction/upiChangeMid',
    encryptRequest: true,
    decryptResponse: true,
  },
  'upiPayments.changeNotification': {
    method: 'POST',
    path: '/transaction/upiChangeNotification',
    encryptRequest: true,
    decryptResponse: true,
  },
  'upiPayments.addCoin': {
    method: 'POST',
    path: '/coin/addUpi',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.utrGetAll': {
    method: 'POST',
    path: '/utrProvider/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.utrCreate': {
    method: 'POST',
    path: '/utrProvider',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.utrUpdate': {
    method: 'POST',
    path: '/utrProvider/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.utrDelete': {
    method: 'POST',
    path: '/utrprovider/delete',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Instant Deposit Providers (laxminarayan InstantDepositProvider)
  'instantDeposit.list': {
    method: 'POST',
    path: '/transaction/all-instant-deposits',
    encryptRequest: true,
    decryptResponse: true,
  },
  'instantDeposit.create': {
    method: 'POST',
    path: '/instantDeposit/create',
    encryptRequest: true,
    decryptResponse: true,
  },
  'instantDeposit.delete': {
    method: 'POST',
    path: '/instantDeposit/delete',
    encryptRequest: true,
    decryptResponse: true,
  },
  'instantDeposit.updateStatus': {
    method: 'POST',
    path: '/instantDeposit/updateStatus',
    encryptRequest: true,
    decryptResponse: true,
  },
  'instantDeposit.updateInstant': {
    method: 'POST',
    path: '/instantDeposit/update-instant',
    encryptRequest: true,
    decryptResponse: true,
  },
  'instantDeposit.updateName': {
    method: 'POST',
    path: '/instantDeposit/update-name',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Deposit Providers /pay-g-mid (laxminarayan Deposit_Withdraw_Providers)
  'depositProviders.list': {
    method: 'POST',
    path: '/payinAccounts/getAllDash',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.create': {
    method: 'POST',
    path: '/payinAccounts/',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.update': {
    method: 'POST',
    path: '/payinAccounts/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.delete': {
    method: 'POST',
    path: '/payinAccounts/delete',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.updateMidNameLink': {
    method: 'POST',
    path: '/payinAccounts/update-mid-name-link',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.updateMidArray': {
    method: 'POST',
    path: '/payinAccounts/update-mid-array',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.removeMidArray': {
    method: 'POST',
    path: '/payinAccounts/remove-mid-array',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.updateUpiArray': {
    method: 'POST',
    path: '/payinAccounts/update-upiArray',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.updateWhatsappNumbers': {
    method: 'POST',
    path: '/payinAccounts/update-whatsapp-numbers',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.updateBonusAndClients': {
    method: 'POST',
    path: '/payinAccounts/updateBonusAndClients',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.updateGatewayAmt': {
    method: 'POST',
    path: '/payinAccounts/updateGatewayAmt',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.updateOrder': {
    method: 'POST',
    path: '/payinAccounts/update-order',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositProviders.cloneIntentPay': {
    method: 'POST',
    path: '/payinAccounts/clone-intent-pay',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Restricted Gateway (admin WhatsAppOnlyGateways)
  'restrictedGateways.get': {
    method: 'POST',
    path: '/payinAccounts/whatsapp-only-gateways/get',
    encryptRequest: true,
    decryptResponse: true,
  },
  'restrictedGateways.set': {
    method: 'POST',
    path: '/payinAccounts/whatsapp-only-gateways/set',
    encryptRequest: true,
    decryptResponse: true,
  },
  'midLimits.get': {
    method: 'POST',
    path: '/payinAccounts/mid-limits/get',
    encryptRequest: true,
    decryptResponse: true,
  },
  'midLimits.upsert': {
    method: 'POST',
    path: '/payinAccounts/mid-limits/upsert',
    encryptRequest: true,
    decryptResponse: true,
  },
  'midLimits.getRecipients': {
    method: 'POST',
    path: '/payinAccounts/mid-limit-alerts/get-recipients',
    encryptRequest: true,
    decryptResponse: true,
  },
  'midLimits.setRecipients': {
    method: 'POST',
    path: '/payinAccounts/mid-limit-alerts/set-recipients',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dailyAccountReport.bankAccounts.list': {
    method: 'GET',
    path: '/bankAccounts',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.bankAccounts.create': {
    method: 'POST',
    path: '/bankAccounts',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.bankAccounts.update': {
    method: 'POST',
    path: '/bankAccounts/update',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.mids.list': {
    method: 'GET',
    path: '/mids',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.mids.create': {
    method: 'POST',
    path: '/mids',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.mids.update': {
    method: 'POST',
    path: '/mids/update',
    encryptRequest: false,
    decryptResponse: true,
  },
  /** Daily Account Report — MID GST / commission charge rate + payment status. */
  'dailyAccountReport.midCharges.set': {
    method: 'POST',
    path: '/midCharges',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.midCharges.paymentStatus': {
    method: 'POST',
    path: '/midCharges/payment-status',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.midCharges.list': {
    method: 'GET',
    path: '/midCharges',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.allotments.create': {
    method: 'POST',
    path: '/midAllotments',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.allotments.reassign': {
    method: 'POST',
    path: '/midAllotments/reassign',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.allotments.revoke': {
    method: 'POST',
    path: '/midAllotments/revoke',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.allotments.active': {
    method: 'GET',
    path: '/midAllotments/active',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.allotments.history': {
    method: 'GET',
    path: '/midAllotments',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.balances.daySheet': {
    method: 'GET',
    path: '/midAllotmentDailyBalances/day-sheet',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.balances.list': {
    method: 'GET',
    path: '/midAllotmentDailyBalances',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.balances.getById': {
    method: 'GET',
    path: '/midAllotmentDailyBalances/{id}',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dailyAccountReport.balances.upsert': {
    type: 'local',
  },
  'dailyAccountReport.balances.correct': {
    type: 'local',
  },
  /** Daily Account Report — MID ledger (withdrawals + payment entries for a day). */
  'dailyAccountReport.entries.ledger': {
    method: 'GET',
    path: '/midAllotmentEntries/ledger',
    encryptRequest: false,
    decryptResponse: true,
  },
  /** Daily Account Report — create payment / expense entry (multipart when image attached). */
  'dailyAccountReport.entries.create': {
    type: 'local',
  },
  // Deposit Config
  'depositConfig.getAll': {
    method: 'POST',
    path: '/depositConfig/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositConfig.add': {
    method: 'POST',
    path: '/depositConfig/add',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositConfig.update': {
    method: 'POST',
    path: '/depositConfig/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Deposit eligibility PnL gate (/api/User/deposit-eligibility-config)
  'depositEligibility.getPnlConfig': {
    method: 'GET',
    path: '/User/deposit-eligibility-config',
    encryptRequest: false,
    decryptResponse: true,
  },
  'depositEligibility.setPnlConfig': {
    method: 'POST',
    path: '/User/deposit-eligibility-config',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Withdrawal Providers (/payout-accounts)
  'withdrawalProviders.list': {
    method: 'POST',
    path: '/payoutAccounts/getAllDash',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalProviders.create': {
    method: 'POST',
    path: '/payoutAccounts/',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalProviders.update': {
    method: 'POST',
    path: '/payoutAccounts/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalProviders.delete': {
    method: 'POST',
    path: '/payoutAccounts/delete',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalProviders.updateAll': {
    method: 'POST',
    path: '/payoutAccounts/updateAll/',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalProviders.updateMidNameLink': {
    method: 'POST',
    path: '/payoutAccounts/update-mid-name-link',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Bot Data
  'botData.filteredUsersByBots': {
    method: 'POST',
    path: '/SubAdmin/get-filtered-users-by-bots',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Bot Performance (laxminarayan sends plain body)
  'botPerformance.callerUserActivity': {
    method: 'POST',
    path: '/SubAdmin/caller-user-activity',
    encryptRequest: false,
    decryptResponse: true,
  },
  'ops.percentageGetAll': {
    method: 'POST',
    path: '/change-percentage/get-All',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.percentageSave': {
    method: 'POST',
    path: '/change-percentage',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.percentageChangeStatus': {
    method: 'POST',
    path: '/change-percentage/change-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.feedbackGetAll': {
    method: 'POST',
    path: '/feedBack/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.feedbackCreate': {
    method: 'POST',
    path: '/feedBack',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.feedbackUpdate': {
    method: 'POST',
    path: '/feedBack/updateById',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.feedbackDelete': {
    method: 'POST',
    path: '/feedBack/getById',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersGetAll': {
    method: 'POST',
    path: '/bannerGames/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersCreate': {
    method: 'POST',
    path: '/bannerGames/create',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersCreateGameLaunch': {
    method: 'POST',
    path: '/bannerGames/create-game-launch',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersCreateWithGameData': {
    method: 'POST',
    path: '/bannerGames/create-with-game-data',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersUploadVideo': {
    type: 'local',
  },
  'ops.bannersDelete': {
    method: 'POST',
    path: '/bannerGames/delete',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersUpdatePosition': {
    method: 'POST',
    path: '/bannerGames/update-position',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersUpdateImage': {
    method: 'POST',
    path: '/bannerGames/update-image',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersUpdate': {
    method: 'POST',
    path: '/bannerGames/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.bannersUploadImageEncrypted': {
    method: 'POST',
    path: '/bannerGames/upload-image-encrypted',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.pushCampaignList': {
    method: 'POST',
    path: '/push-campaign/list',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.pushCampaignCreate': {
    method: 'POST',
    path: '/push-campaign/create',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.pushCampaignUpdate': {
    method: 'POST',
    path: '/push-campaign/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.pushCampaignPause': {
    method: 'POST',
    path: '/push-campaign/pause',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.pushCampaignResume': {
    method: 'POST',
    path: '/push-campaign/resume',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.pushCampaignCancel': {
    method: 'POST',
    path: '/push-campaign/cancel',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.pushCampaignSendNow': {
    method: 'POST',
    path: '/push-campaign/send-now',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.pushCampaignRestart': {
    method: 'POST',
    path: '/push-campaign/restart',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.withdrawalBlockGetAll': {
    method: 'POST',
    path: '/user-withdrawal-block/getAll',
    encryptRequest: false,
    decryptResponse: true,
  },
  'ops.withdrawalBlockAdd': {
    method: 'POST',
    path: '/user-withdrawal-block/add',
    encryptRequest: false,
    decryptResponse: true,
  },
  'ops.withdrawalBlockEdit': {
    method: 'POST',
    path: '/user-withdrawal-block/edit',
    encryptRequest: false,
    decryptResponse: true,
  },
  'ops.ggrAlertRecipientsGet': {
    method: 'POST',
    path: '/ggr-alert/recipients/get',
    encryptRequest: false,
    decryptResponse: true,
  },
  'ops.ggrAlertRecipientsSet': {
    method: 'POST',
    path: '/ggr-alert/recipients/set',
    encryptRequest: false,
    decryptResponse: true,
  },
  'ops.ggrAlertLogsGetAll': {
    method: 'POST',
    path: '/ggr-alert/logs/getAll',
    encryptRequest: false,
    decryptResponse: true,
  },
  'ops.ggrAlertRunCheck': {
    method: 'POST',
    path: '/ggr-alert/run-check',
    encryptRequest: false,
    decryptResponse: true,
  },
  'ops.betConstructGetAll': {
    method: 'POST',
    path: '/BetConstruct/get-all-games',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.betConstructUpdateImage': {
    method: 'POST',
    path: '/BetConstruct/Update-game-image',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.betConstructUpdateStatus': {
    method: 'POST',
    path: '/BetConstruct/Update-game-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.casinoGetData': {
    method: 'POST',
    path: '/casinoGames/getDataWithPages',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.casinoGetProviders': {
    method: 'POST',
    path: '/Qtech/Get-provider',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.casinoGetConfig': {
    method: 'GET',
    path: '/configs',
    encryptRequest: false,
    decryptResponse: false,
  },
  'ops.casinoSetActiveProvider': {
    method: 'POST',
    path: '/change-percentage/active-casino-providers',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.casinoMiraiGet': {
    method: 'POST',
    path: '/change-percentage/mirai-casino',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.casinoMiraiStatus': {
    method: 'POST',
    path: '/change-percentage/status-mirai-casino',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.casinoEditGame': {
    method: 'POST',
    path: '/Qtech/Edit-Games',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.casinoAddTableId': {
    method: 'POST',
    path: '/Qtech/Add-tableId',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.nonPerformingUser': {
    method: 'POST',
    path: '/User/nonPerformingUser',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.addNonPerformingComment': {
    method: 'POST',
    path: '/User/add-non-performing-comment',
    encryptRequest: true,
    decryptResponse: false,
  },
  'ops.activeCustomers': {
    method: 'POST',
    path: '/User/get-active-customers',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.inactiveDeposit': {
    method: 'POST',
    path: '/transaction/inactive-customer-deposit',
    encryptRequest: true,
    decryptResponse: true,
    timeout: 180000,
  },
  'users.nonPerformingActive': {
    method: 'POST',
    path: '/User/inactive-7days-active-today',
    encryptRequest: true,
    decryptResponse: true,
  },
  'users.laxmi999': {
    method: 'POST',
    path: '/SubAdmin/historical-wallet-summary-with-users',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.newDeposits': {
    method: 'POST',
    path: '/transaction/inactive-customer-months-deposit',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.dumpUsersUpdate': {
    method: 'POST',
    path: '/User/update-dump',
    encryptRequest: true,
    // Ack-only response — skip decrypt (avoids main-process stall on empty/plain payloads).
    decryptResponse: false,
  },
  'ops.playerRtpQtech': {
    method: 'POST',
    path: '/Qtech/rtp-by-users-per-game',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.playerRtpExchange': {
    method: 'POST',
    path: '/exchange/client-wise-report',
    encryptRequest: true,
    // Old UI uses decryptData-style full object, then Object.entries(res.payload).
    decryptResponse: true,
    keepDataEnvelope: true,
  },
  'ops.myCustomersGetAll': {
    method: 'POST',
    path: '/SubAdmin/get-all-customer',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.myCustomersNonPerforming': {
    method: 'POST',
    path: '/SubAdmin/non-performing',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.myCustomersInactiveDeposit': {
    method: 'POST',
    path: '/SubAdmin/inActive-deposit',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.myCustomersCallerActiveInactive': {
    method: 'POST',
    path: '/SubAdmin/caller-active-inactive',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.myCustomersCallerDepositFirst': {
    method: 'POST',
    path: '/SubAdmin/caller-deposit-first',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.myCustomersCallerActiveToday': {
    method: 'POST',
    path: '/SubAdmin/caller-active-today',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.myCustomersAddComment': {
    method: 'POST',
    path: '/SubAdmin/add-comment',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Caller comment map — used by Incoming Bot Call "View All". */
  'ops.getCaller': {
    method: 'POST',
    path: '/SubAdmin/get-caller',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.myCustomersDeposit': {
    method: 'POST',
    path: '/SubAdmin/myCustomerDeposit',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.customerSupportGetAll': {
    method: 'POST',
    path: '/SubAdmin/get-all-customerSupport',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.customerSupportDeposit': {
    method: 'POST',
    path: '/SubAdmin/get-all-customerSupport-deposit',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.blockCaller': {
    method: 'POST',
    path: '/SubAdmin/block-caller',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.updateCity': {
    method: 'POST',
    path: '/SubAdmin/updateCity',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Leaderboard (laxminarayan Leaderboard / CustomerCount)
  'leaderboard.list': {
    method: 'POST',
    path: '/subAdmin/caller-leaderBoard',
    encryptRequest: true,
    decryptResponse: true,
  },
  'leaderboard.callerUsers': {
    method: 'POST',
    path: '/User/callerUserList',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.updateAppCallers': {
    method: 'POST',
    path: '/SubAdmin/update-app-callers',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.updateCustomer': {
    method: 'POST',
    path: '/SubAdmin/update-customer',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.callerReport': {
    method: 'POST',
    path: '/SubAdmin/caller-report',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.callerAllotmentSubadmins': {
    method: 'POST',
    path: '/SubAdmin/subadmins-by-role',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.updateCallerHead': {
    method: 'POST',
    path: '/SubAdmin/update-caller-head',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.removeCallerHead': {
    method: 'POST',
    path: '/SubAdmin/remove-caller-head',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.assignSubadminEmpcode': {
    method: 'POST',
    path: '/SubAdmin/assign-subadmin-empcode',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.updateOfficeLocation': {
    method: 'POST',
    path: '/SubAdmin/update-office-location',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.updateSubadminAttributes': {
    method: 'POST',
    path: '/SubAdmin/update-subadmin-attributes',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.updateLanguage': {
    method: 'POST',
    path: '/SubAdmin/update-language',
    encryptRequest: true,
    decryptResponse: true,
  },
  // KYC (admin-panel-domains KYC.tsx flow)
  'ops.kycReject': {
    method: 'POST',
    path: '/kyc/reject',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Bank verification step before OTP (POST /kyc/kyc)
  'ops.kycApprove': {
    method: 'POST',
    path: '/kyc/kyc',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Final approve after customer + admin OTP
  'ops.kycAdminOtp': {
    method: 'POST',
    path: '/kyc/kycAdminOtp',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.kycSendOtp': {
    method: 'POST',
    path: '/kyc/send-otp',
    encryptRequest: false,
    decryptResponse: false,
  },
  'ops.kycManualUpdate': {
    method: 'POST',
    path: '/kyc/manualKycUpdate',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.kycVerifyUpi': {
    method: 'POST',
    path: '/kyc/verify-upi',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.kycCheckReject': {
    method: 'POST',
    path: '/kyc/check-reject-kyc',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.kycCheckDoc': {
    method: 'POST',
    path: '/Kyc/check-doc-kyc',
    encryptRequest: true,
    decryptResponse: true,
  },
  'ops.kycCheckManual': {
    method: 'POST',
    path: '/Kyc/check-manual-kyc',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Mobile App — config only (no remote API); returned from main so CDN base stays private
  'mobileApp.getLinks': {
    type: 'local',
  },

  // Dashboards & Analytics (ported from admin-panel-domains)
  'dashboard.summary': {
    method: 'POST',
    path: '/User/dashboard',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.depositCount': {
    method: 'POST',
    path: '/User/depositCount',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.activeCustomers': {
    method: 'POST',
    path: '/User/get-active-customers',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.activeCustomersCategory': {
    method: 'POST',
    path: '/User/get-active-customers-categorywise',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.nonPerformingUser': {
    method: 'POST',
    path: '/User/nonPerformingUser',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.playedTodayYesterday': {
    method: 'POST',
    path: '/User/played-today-yesterday',
    encryptRequest: true,
    decryptResponse: true,
  },
  'gtel.calls': {
    method: 'GET',
    path: '/dialer/calls',
    encryptRequest: false,
    decryptResponse: true,
  },
  'gtel.dispositions': {
    method: 'GET',
    path: '/dialer/dispositions',
    encryptRequest: false,
    decryptResponse: true,
  },
  'gtel.callDetails': {
    method: 'GET',
    path: '/dialer/call/{callId}',
    encryptRequest: false,
    decryptResponse: true,
  },
  'gtel.clickToCall': {
    method: 'POST',
    path: '/dialer/click-to-call',
    encryptRequest: false,
    decryptResponse: true,
  },
  // Path uses original call; body.callId is the new dialer id (admin Click2CallBtn).
  'gtel.redial': {
    method: 'POST',
    path: '/dialer/call/{originalCallId}/redial',
    encryptRequest: false,
    decryptResponse: true,
  },
  'gtel.hangup': {
    method: 'POST',
    path: '/dialer/hangup',
    encryptRequest: false,
    decryptResponse: true,
  },
  'gtel.updateDisposition': {
    method: 'POST',
    path: '/dialer/call/{callId}/disposition',
    encryptRequest: false,
    decryptResponse: true,
  },
  'gtel.quickStatus': {
    method: 'GET',
    path: '/dialer/call/{callId}/quick-status',
    encryptRequest: false,
    decryptResponse: true,
  },
  'gtel.updateMetadata': {
    method: 'PUT',
    path: '/dialer/call/{callId}/metadata',
    encryptRequest: false,
    decryptResponse: true,
  },
  // Narad Ask (external) — Bearer from env NARAD_ASK_TOKEN overrides default.
  'gtel.naradAsk': {
    method: 'POST',
    path: 'https://narad.laxminarayan.live/ask',
    encryptRequest: false,
    decryptResponse: false,
    headers: {
      Authorization:
        'Bearer 78bc61f239eecdcddf48bc5c1ae7a999af3a4889058620edffa8597157b6ac25',
    },
  },
  'gtel.callerDashboard': {
    method: 'GET',
    path: '/dialer/caller-dashboard',
    encryptRequest: false,
    decryptResponse: true,
  },
  /** Caller Break — status / toggle / history / summary */
  'caller.breakStatus': {
    method: 'POST',
    path: '/SubAdmin/break-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.toggleBreak': {
    method: 'POST',
    path: '/SubAdmin/toggle-break',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.breakHistory': {
    method: 'POST',
    path: '/SubAdmin/break-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'caller.breakSummary': {
    method: 'POST',
    path: '/SubAdmin/break-summary',
    encryptRequest: true,
    decryptResponse: true,
  },
  'campaign.list': {
    method: 'GET',
    path: '/campaign',
    encryptRequest: false,
    decryptResponse: true,
  },
  'campaign.get': {
    method: 'GET',
    path: '/campaign/{campaignId}',
    encryptRequest: false,
    decryptResponse: true,
  },
  'campaign.create': {
    method: 'POST',
    path: '/campaign',
    encryptRequest: false,
    decryptResponse: true,
  },
  'campaign.update': {
    method: 'PUT',
    path: '/campaign/{campaignId}',
    encryptRequest: false,
    decryptResponse: true,
  },
  'campaign.duplicate': {
    method: 'POST',
    path: '/campaign/{campaignId}/duplicate',
    encryptRequest: false,
    decryptResponse: true,
  },
  'campaign.listData': {
    method: 'GET',
    path: '/campaign/{campaignId}/data',
    encryptRequest: false,
    decryptResponse: true,
  },
  'campaign.addData': {
    method: 'POST',
    path: '/campaign/{campaignId}/data',
    encryptRequest: false,
    decryptResponse: true,
  },
  'campaign.createLeads': {
    method: 'POST',
    path: '/campaign/{campaignId}/leads',
    encryptRequest: false,
    decryptResponse: true,
  },
  'campaign.nextCall': {
    method: 'GET',
    path: '/campaign/next-call',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dashboard.wco': {
    method: 'POST',
    path: '/User/wco',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.qtech': {
    method: 'POST',
    path: '/Qtech/store-bet-All',
    encryptRequest: false,
    decryptResponse: false,
    // Full envelope: { profit, payload, walletHistory } — do not unwrap to .payload only.
    keepDataEnvelope: true,
  },
  'dashboard.falcon': {
    method: 'POST',
    path: '/falcon/falcon-own-ggr',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.jetfair': {
    method: 'POST',
    path: '/jetfair/jetfair-match-date-ggr',
    encryptRequest: true,
    decryptResponse: true,
  },
  // keepDataEnvelope: page reads `.payload` like laxminarayan FalconRateManagement
  'dashboard.jetfairByEvent': {
    method: 'POST',
    path: '/jetfair/jetfair-match-date-ggr-by-event',
    encryptRequest: true,
    decryptResponse: true,
    keepDataEnvelope: true,
  },
  'dashboard.falconByEvent': {
    method: 'POST',
    path: '/falcon/falcon-own-ggr-by-event',
    encryptRequest: true,
    decryptResponse: true,
    keepDataEnvelope: true,
  },
  // Live Match Total — Laxmi book via laxminarayan (encrypted response)
  'dashboard.finalBookLaxmi': {
    method: 'POST',
    path: '/SubAdmin/final-book-laxmi',
    encryptRequest: false,
    decryptResponse: true,
  },
  // Live Match Total (external AAA hosts — absolute URLs)
  'dashboard.oddsGameList': {
    method: 'GET',
    path: 'https://nodebackend.aaryapaar.exchange/api/v2/odds/gameList',
    encryptRequest: false,
    decryptResponse: false,
  },
  // Live Match Total (Master) — same body/filters contract as final-book-laxmi
  'dashboard.finalBookVip': {
    method: 'POST',
    path: '/SubAdmin/final-book-vip',
    encryptRequest: false,
    decryptResponse: true,
  },
  // Live Match Total (Master & Laxmi)
  'dashboard.finalBookBoth': {
    method: 'POST',
    path: '/SubAdmin/final-book',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dashboard.zehnRiskOs': {
    method: 'GET',
    path: 'https://nodeadmin.aaryapaar.exchange/api/v1/zehnRiskAnalysis?providerCode=OS_PRODUCTION',
    encryptRequest: false,
    decryptResponse: false,
  },
  'dashboard.zehnRiskVip': {
    method: 'GET',
    path: 'https://nodeadmin.aaryapaar.exchange/api/v1/zehnRiskAnalysis?providerCode=FairBetVip_Prod',
    encryptRequest: false,
    decryptResponse: false,
  },
  'dashboard.aaaGameWise': {
    method: 'POST',
    path: 'https://nodeadmin.aaryapaar.exchange/api/v1/gameWisePlusMinus',
    encryptRequest: false,
    decryptResponse: false,
  },
  // AAA zehnPL (external host — absolute URL; axios ignores baseURL)
  'dashboard.aaaZehnPl': {
    method: 'POST',
    path: 'https://nodeadmin.aaryapaar.exchange/api/v1/zehnPL',
    encryptRequest: false,
    decryptResponse: false,
  },
  'dashboard.masterAaaZehnPl': {
    method: 'POST',
    path: 'https://nodeadmin.aaryapaar.exchange/api/v1/zehnPL?providerCode=FairBetVip_Prod',
    encryptRequest: false,
    decryptResponse: false,
  },
  // Master Dashboard (fairbets.vip host — laxminarayan MasterDashboard)
  'dashboard.masterWco': {
    method: 'POST',
    path: 'https://fairbets.vip/api/User/wco',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.masterFalcon': {
    method: 'POST',
    path: 'https://fairbets.vip/api/falcon/falcon-own-ggr',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.masterSatta': {
    method: 'POST',
    path: 'https://fairbets.vip/api/User/sattaMarketOverallGGR',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.satta': {
    method: 'POST',
    path: '/User/sattaMarketOverallGGR',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Laxmi NandiPlatform — plain JSON body; response may be encrypted envelope
  'dashboard.nandiPlatformDetails': {
    method: 'POST',
    path: '/SubAdmin/nandiPlatformDetails',
    encryptRequest: false,
    decryptResponse: true,
    keepDataEnvelope: true,
  },
  'dashboard.nandiPlatformByMarket': {
    method: 'POST',
    path: '/SubAdmin/nandiPlatformByMarket',
    encryptRequest: false,
    decryptResponse: true,
    keepDataEnvelope: true,
  },
  'dashboard.nandiPlatformPlayers': {
    method: 'POST',
    path: '/SubAdmin/nandiPlatformPlayers',
    encryptRequest: false,
    decryptResponse: true,
    keepDataEnvelope: true,
    timeout: 120000,
  },
  'dashboard.betConstruct': {
    method: 'POST',
    path: '/BetConstruct/store-bet-ggr',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.betConstructGameWiseGgr': {
    method: 'POST',
    path: '/BetConstruct/game-wise-ggr',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.sportBook': {
    method: 'POST',
    path: '/vking/vking-match-date-ggr',
    encryptRequest: false,
    // Laxmi safeDecrypts response.data.data before reading payload.
    decryptResponse: true,
    // Laxmi Dashboard.getSBGGR — required by vking (env XCHECK_HEADER overrides).
    headers: {
      xcheck: 'Bearer 7291d69f36328f9b9650f6a019fe4dbd0ec2bbecb508',
    },
  },
  'dashboard.plutus': {
    method: 'POST',
    path: '/User/plutus-gaming',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.indianDiva': {
    method: 'POST',
    path: '/User/indian-diva',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.ludo': {
    method: 'POST',
    path: '/Ludo/admin/house-stats',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.ludoUserGgrByRound': {
    method: 'POST',
    path: '/Ludo/admin/user-ggr-by-round',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.ludoGameIds': {
    method: 'POST',
    path: '/change-percentage/game-ids/get',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.ludoGameIdsUpdate': {
    method: 'POST',
    path: '/change-percentage/game-ids/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.ludoRtp': {
    method: 'POST',
    path: '/Ludo/admin/rtp',
    encryptRequest: false,
    decryptResponse: false,
  },
  'dashboard.ludoRtpGet': {
    method: 'GET',
    path: '/Ludo/admin/rtp',
    encryptRequest: false,
    decryptResponse: false,
  },
  // Player-wise RTP (admin-panel-domains LudoPlayerWiseRtp)
  'dashboard.ludoPlayerRtpUsers': {
    method: 'GET',
    path: '/Ludo/admin/rtp/users',
    encryptRequest: false,
    decryptResponse: true,
  },
  'dashboard.ludoPlayerRtpUsersSet': {
    method: 'POST',
    path: '/Ludo/admin/rtp/users',
    encryptRequest: false,
    decryptResponse: false,
  },
  'dashboard.activeExchangeGet': {
    method: 'POST',
    path: '/change-percentage/active-exchange-providers',
    encryptRequest: true,
    decryptResponse: true,
  },
  'dashboard.activeExchangeUpdate': {
    method: 'POST',
    path: '/change-percentage/active-exchange-providers-update',
    encryptRequest: false,
    decryptResponse: false,
  },
  'dashboard.appDeposit': {
    method: 'POST',
    path: '/transaction/app-deposit',
    encryptRequest: true,
    decryptResponse: true,
  },
  'analytics.userBalance': {
    method: 'POST',
    path: '/change-percentage/get-user-balance',
    encryptRequest: true,
    decryptResponse: true,
  },
  'analytics.userAnalytics': {
    method: 'POST',
    path: '/User/analytics',
    encryptRequest: false,
    decryptResponse: true,
  },
  'profitLoss.depositWithdrawal': {
    method: 'POST',
    path: '/transaction/deposit-withdrawal',
    encryptRequest: true,
    decryptResponse: true,
  },
  'profitLoss.list': {
    method: 'POST',
    path: '/User/getProfitLoss',
    encryptRequest: true,
    decryptResponse: true,
  },
  // Master Flow (AAA hierarchy — plain SubAdmin endpoints, same as laxminarayan)
  'masterFlow.masters': {
    method: 'POST',
    path: '/SubAdmin/masters-aaa',
    encryptRequest: false,
    decryptResponse: false,
  },
  'masterFlow.superMasters': {
    method: 'POST',
    path: '/SubAdmin/super-masters-aaa',
    encryptRequest: false,
    decryptResponse: false,
  },
  'masterFlow.superAdmins': {
    method: 'POST',
    path: '/SubAdmin/super-admins-aaa',
    encryptRequest: false,
    decryptResponse: false,
  },
  // User Report (wallet history hub)
  'userReport.encryptedId': {
    method: 'POST',
    path: '/User/encryptedId',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.topCasinoGames': {
    method: 'POST',
    path: '/User/top-casino-games',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.walletHistory': {
    method: 'POST',
    path: '/wallet-History',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.walletHistoryCustomer': {
    method: 'POST',
    path: '/wallet-History/customer',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.betAmountsByCategory': {
    method: 'POST',
    path: '/User/get-bet-amounts-by-category',
    encryptRequest: true,
    // Unwrap if encrypted; plain category maps pass through unwrap unchanged.
    decryptResponse: true,
  },
  'userReport.bonusTotalEarning': {
    method: 'POST',
    path: '/bonus-wallet/user-total-earning',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.bonusApprovedTotal': {
    method: 'POST',
    path: '/bonus-wallet/user-approved-transaction-total',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.userExposure': {
    method: 'POST',
    path: '/User/user-exposer',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.userExposureLists': {
    method: 'POST',
    path: '/User/user-exposer-lists',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.bonusWalletHistory': {
    method: 'POST',
    path: '/bonus-wallet/getUserBonusWalletHistory',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.bonusWalletHistoryReferral': {
    method: 'POST',
    path: '/bonus-wallet/getUserBonusWalletHistoryReferral',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.wcoPendingBet': {
    method: 'POST',
    path: '/User/find-wco-pending-bet',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.exchangePendingBet': {
    method: 'POST',
    path: '/User/find-exchange-pending-bet',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Laxmi UserExposure → Plutus Gaming pending bets (plain body). */
  'userReport.plutusPendingBets': {
    method: 'POST',
    path: '/Ludo/user/pending-bets',
    encryptRequest: false,
    decryptResponse: false,
  },
  'userReport.updateBetsAdmin': {
    method: 'POST',
    path: '/User/update-bets-admin',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.updateBetsFalcon': {
    method: 'POST',
    path: '/User/update-bets-falcon',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.updateBetsJetfair': {
    method: 'POST',
    path: '/User/update-bets-jetfair',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.updateWcoWinning': {
    method: 'POST',
    path: '/User/update-wcoWinning',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.updateExchangePendingBet': {
    method: 'POST',
    path: '/User/find-exchange-pending-bet-and-update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.gameHistory': {
    method: 'POST',
    path: '/User/get-game-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.starlineHistory': {
    method: 'POST',
    path: '/User/get-starline-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.kingBazarHistory': {
    method: 'POST',
    path: '/User/get-kingbazar-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.instantWorliHistory': {
    method: 'POST',
    path: '/User/get-instantWorli-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.qtechHistory': {
    method: 'POST',
    path: '/User/get-qtech-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.jetfairHistory': {
    method: 'POST',
    path: '/User/get-jetfair-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.falconHistory': {
    method: 'POST',
    path: '/User/get-falcon-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.crazyWheelHistory': {
    method: 'POST',
    path: '/User/get-crazywheel-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.transactionHistory': {
    method: 'POST',
    path: '/User/get-transaction-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.removeBonus': {
    method: 'POST',
    path: '/bonus-wallet/remove-bonus',
    encryptRequest: true,
    decryptResponse: false,
  },
  'userReport.addBonus': {
    method: 'POST',
    path: '/bonus-wallet/add-bonus',
    encryptRequest: true,
    decryptResponse: false,
  },
  'userReport.addCoin': {
    method: 'POST',
    path: '/coin/add',
    encryptRequest: true,
    decryptResponse: true,
  },
  'userReport.qtechStoreBet': {
    method: 'POST',
    path: '/Qtech/store-bet',
    encryptRequest: false,
    decryptResponse: false,
  },
  'userReport.qtechMissingBets': {
    method: 'POST',
    path: '/Qtech/store-bet-comparision',
    encryptRequest: false,
    decryptResponse: false,
  },
  'userReport.qtechRtp': {
    method: 'POST',
    path: '/Qtech/rtp',
    encryptRequest: false,
    decryptResponse: false,
  },
  'userReport.jetfairMapping': {
    method: 'POST',
    path: '/jetfair/jetfair-mapping',
    encryptRequest: false,
    decryptResponse: false,
  },
  'userReport.smMapping': {
    method: 'POST',
    path: '/sattaMatka/sattaMatka-mapping',
    encryptRequest: false,
    decryptResponse: false,
  },
  'userReport.settleSmBets': {
    method: 'POST',
    path: '/User/findBetAndUpdate-sattamatka',
    encryptRequest: false,
    decryptResponse: false,
  },
  'userReport.settleJetfair': {
    method: 'POST',
    path: '/jetfair/Settlemarket',
    encryptRequest: false,
    decryptResponse: true,
  },
  // Indian Divas Settle (Laxmi User Report → revealer)
  'userReport.indianDivasPendingBets': {
    method: 'POST',
    path: '/revealer/pending-bets',
    encryptRequest: false,
    decryptResponse: true,
  },
  'userReport.indianDivasUpdateBetStatus': {
    method: 'POST',
    path: '/revealer/update-bet-status',
    encryptRequest: false,
    decryptResponse: true,
  },
  'userReport.indianDivasRollbackAll': {
    method: 'POST',
    path: '/revealer/rollback-all-pending',
    encryptRequest: false,
    decryptResponse: true,
  },
  'userReport.settleGameBet': {
    method: 'POST',
    path: '/User/update-status-l-to-w',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Incoming Bot Call — list via getAll-exotel; sync pulls Exotel into DB;
  // processCall stays on helper.callingbot.live (local); create/addComment for comments.
  'incomingBot.list': { type: 'local' },
  'incomingBot.processCall': { type: 'local' },
  'incomingBot.getAll': {
    method: 'POST',
    path: '/incoming-bot-call/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  'incomingBot.getAllExotel': {
    method: 'POST',
    path: '/incoming-bot-call/getAll-exotel',
    encryptRequest: true,
    decryptResponse: true,
  },
  'incomingBot.sync': {
    method: 'POST',
    path: '/incoming-bot-call/sync',
    encryptRequest: false,
    decryptResponse: true,
  },
  'incomingBot.addComment': {
    method: 'POST',
    path: '/incoming-bot-call/add-comment',
    encryptRequest: true,
    // Laxmi does not decrypt this response — plain success body.
    decryptResponse: false,
  },

  // Roles & Responsibilities
  'roles.list': {
    method: 'POST',
    path: '/roles',
    encryptRequest: true,
    decryptResponse: true,
  },
  'roles.add': {
    method: 'POST',
    path: '/roles/add',
    encryptRequest: true,
    decryptResponse: true,
  },
  'roles.update': {
    method: 'POST',
    path: '/roles/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'roles.delete': {
    method: 'POST',
    path: '/roles/delete',
    encryptRequest: true,
    decryptResponse: true,
  },
  'roles.clone': {
    method: 'POST',
    path: '/roles/clone',
    encryptRequest: true,
    decryptResponse: true,
  },
  'responsibilities.list': {
    method: 'POST',
    path: '/responsibilities',
    encryptRequest: true,
    decryptResponse: true,
  },
  'responsibilities.add': {
    method: 'POST',
    path: '/responsibilities/add',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Coin Permission page (Add_Roles_And_Responsibilities in the web panel)
  'subadmin.updateCoinRoles': {
    method: 'POST',
    path: '/SubAdmin/update-coin-roles',
    encryptRequest: true,
    decryptResponse: true,
  },
  'subadmin.removeCoinPermission': {
    method: 'POST',
    path: '/SubAdmin/removeCoin',
    encryptRequest: true,
    decryptResponse: true,
  },
  'subadmin.getSubadmin': {
    method: 'POST',
    path: '/SubAdmin/get-subadmin',
    encryptRequest: true,
    decryptResponse: true,
  },
  'coin.getSubadminCoinHistory': {
    method: 'POST',
    path: '/coin/getSubadminCoinHistory',
    encryptRequest: true,
    decryptResponse: true,
  },
  'coin.getSubadminCoinHistoryCumulative': {
    method: 'POST',
    path: '/coin/getSubadminCoinHistoryCumulative',
    encryptRequest: true,
    decryptResponse: true,
  },
  'subadmin.updateAppHeads': {
    method: 'POST',
    path: '/SubAdmin/update-app-heads',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Casino Switch
  'casinoSwitch.list': {
    method: 'POST',
    path: '/change-percentage/active-casino-providers/get',
    encryptRequest: true,
    decryptResponse: true,
  },
  'casinoSwitch.create': {
    method: 'POST',
    path: '/change-percentage/active-casino-providers/create',
    encryptRequest: true,
    decryptResponse: true,
  },
  'casinoSwitch.changeStatus': {
    method: 'POST',
    path: '/change-percentage/active-casino-providers/change-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'casinoSwitch.delete': {
    method: 'POST',
    path: '/change-percentage/active-casino-providers/delete',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Top Games
  'topGames.completeDoc': {
    method: 'POST',
    path: '/change-percentage/top-games/complete-doc',
    encryptRequest: true,
    decryptResponse: true,
  },
  'topGames.removeAtPosition': {
    method: 'POST',
    path: '/change-percentage/top-games/remove-game-at-position-test',
    encryptRequest: false,
    decryptResponse: false,
  },
  'topGames.updateStatus': {
    method: 'POST',
    path: '/change-percentage/top-games/update-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'topGames.addGameById': {
    method: 'POST',
    path: '/change-percentage/top-games/add-game-by-id',
    encryptRequest: true,
    decryptResponse: true,
  },
  'topGames.addGameDetails': {
    method: 'POST',
    path: '/change-percentage/top-games/add-game-details',
    encryptRequest: true,
    decryptResponse: true,
  },
  'topGames.addGameObject': {
    method: 'POST',
    path: '/change-percentage/top-games/add-game-object',
    encryptRequest: true,
    decryptResponse: true,
  },
  'topGames.updateImage': {
    method: 'POST',
    path: '/change-percentage/top-games/update-image',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Deposit List (approved deposit/withdrawal report)
  'depositList.report': {
    method: 'POST',
    path: '/transaction/approved-deposit-withdrawal-report',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Bonus Wallet
  'bonusWallet.transferRequests': {
    method: 'POST',
    path: '/bonus-wallet/get-transferRequest',
    encryptRequest: true,
    decryptResponse: true,
  },
  'bonusWallet.updateTransferRequest': {
    method: 'POST',
    path: '/bonus-wallet/update-transferRequest',
    encryptRequest: true,
    decryptResponse: true,
  },
  'bonusWallet.fundRequestSummary': {
    method: 'POST',
    path: '/bonus-wallet/fund-request',
    encryptRequest: true,
    decryptResponse: true,
  },
  'bonusWallet.fundPending': {
    method: 'POST',
    path: '/bonus-wallet/fund-pending',
    encryptRequest: true,
    decryptResponse: true,
  },
  'bonusWallet.fundApproved': {
    method: 'POST',
    path: '/bonus-wallet/fund-approved',
    encryptRequest: true,
    decryptResponse: true,
  },
  'bonusWallet.fundTransferIn': {
    method: 'POST',
    path: '/bonus-wallet/fund-transfer-in-bonus-wallet',
    encryptRequest: true,
    decryptResponse: true,
  },
  'bonusWallet.history': {
    method: 'POST',
    path: '/bonus-wallet/get-history',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Deposit Approved Report
  'depositApproved.transactions': {
    method: 'POST',
    path: '/transaction/getAllTransaction',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositApproved.approvedSum': {
    method: 'POST',
    path: '/payinAccounts/getApprovedSum',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositApproved.gatewayNames': {
    method: 'POST',
    path: '/payinAccounts/getPayinGatewayName',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositApproved.fundRequest': {
    method: 'POST',
    path: '/SubAdmin/fund-request',
    encryptRequest: true,
    decryptResponse: true,
  },
  'depositApproved.scannerData': {
    method: 'POST',
    path: '/transaction/get-scanner-data',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Unique Deposit Pending
  'uniquePending.list': {
    method: 'POST',
    path: '/transaction/unique-pending-deposits',
    encryptRequest: true,
    decryptResponse: true,
  },
  'uniquePending.fundRequest': {
    method: 'POST',
    path: '/SubAdmin/fund-request',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Dual summary APIs — primary Unique Pending list + analytics (admin-panel parity). */
  'uniquePending.amountSummary': {
    method: 'POST',
    path: '/transaction/unique-pending-amount-summary',
    encryptRequest: true,
    decryptResponse: true,
  },
  'uniquePending.amountAllSummary': {
    method: 'POST',
    path: '/transaction/unique-pending-amount-all-summary',
    encryptRequest: true,
    decryptResponse: true,
  },
  'uniquePending.message': {
    method: 'POST',
    path: '/transaction/uniquePending-message',
    encryptRequest: true,
    decryptResponse: true,
  },
  'uniquePending.statusChange': {
    method: 'POST',
    path: '/transaction/uniquePending-status-change',
    encryptRequest: true,
    decryptResponse: true,
  },
  'uniquePending.mids': {
    method: 'POST',
    path: '/payinAccounts/getAllDistinctMids',
    encryptRequest: false,
    decryptResponse: true,
  },

  // Deposit page
  /** Deposit → Read Notifications list. */
  'deposits.appNotifications': {
    method: 'POST',
    path: '/appNotifications/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Deposit → Bank statement customer lookup (UTR / VPA). */
  'deposits.bankStatementCustomer': {
    method: 'POST',
    path: '/transaction/bank-statement-customer',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Deposit → Deposit ↔ Withdrawal linked records. */
  'deposits.depositWithdrawalLinks': {
    method: 'POST',
    path: '/transaction/deposit-withdrawal-link',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.transactions': {
    method: 'POST',
    path: '/transaction/getAllTransaction',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.fundRequest': {
    method: 'POST',
    path: '/SubAdmin/fund-request',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.mids': {
    method: 'POST',
    path: '/payinAccounts/getAllMidOld',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.gateways': {
    method: 'POST',
    path: '/payinAccounts/getPayinGatewayName',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.updateStatus': {
    method: 'POST',
    path: '/transaction/update-deposit-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.approvePending': {
    method: 'POST',
    path: '/transaction/approve-pending-by-orderId',
    encryptRequest: false,
    decryptResponse: false,
  },
  'deposits.check': {
    method: 'POST',
    path: '/transaction/check-deposit',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.scannerData': {
    method: 'POST',
    path: '/transaction/get-scanner-data',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.addCoin': {
    method: 'POST',
    path: '/coin/add',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.updateGatewayName': {
    method: 'POST',
    path: '/transaction/updatePaymentGatewayName',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.stateWise': {
    method: 'POST',
    path: '/transaction/state-deposit',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.activeCustomerState': {
    method: 'POST',
    path: '/User/active-customer-state',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.updatePaymentByOrderId': {
    method: 'POST',
    path: '/transaction/update-payment-by-orderId',
    encryptRequest: true,
    decryptResponse: true,
  },
  'deposits.updateUserOldName': {
    method: 'POST',
    path: '/User/updateUserOldName',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Withdrawal page
  'withdrawals.transactions': {
    method: 'POST',
    path: '/transaction/getAllTransaction',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.fundRequest': {
    method: 'POST',
    path: '/SubAdmin/fund-request',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.payoutAccounts': {
    method: 'POST',
    path: '/payoutAccounts/getAll-active',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.statusUpdate': {
    method: 'POST',
    path: '/transaction/withdrawal-status-update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.lock': {
    method: 'POST',
    path: '/transaction/update-withdrawal-status',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.unlock': {
    method: 'POST',
    path: '/transaction/update-withdrawal-unlock',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.check': {
    method: 'POST',
    path: '/transaction/check-withdrawal',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.playedBifurcation': {
    method: 'POST',
    path: '/transaction/withdrawal-played-bifurcation',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.mids': {
    method: 'POST',
    path: '/payinAccounts/getAllMidOld',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.bulkLock': {
    method: 'POST',
    path: '/transaction/bulk-lock',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.bulkUnlock': {
    method: 'POST',
    path: '/transaction/bulk-unlock',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.bulkApprove': {
    method: 'POST',
    path: '/transaction/bulk-Approve',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.bulkManualApprove': {
    method: 'POST',
    path: '/transaction/bulk-manual-approved',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.delayReason': {
    method: 'POST',
    path: '/transaction/delay-reason',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.availableBanks': {
    method: 'POST',
    path: '/change-percentage/available-banks/get',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.beneficiaryAccountsUserCount': {
    method: 'POST',
    path: '/User/beneficiary-accounts-user-count',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.createAvailableBanks': {
    method: 'POST',
    path: '/change-percentage/available-banks/create',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.updateAvailableBanks': {
    method: 'POST',
    path: '/change-percentage/available-banks/update',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.addBeneficiary': {
    method: 'POST',
    path: '/User/add-beneficiary-account',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawals.syncBeneficiary': {
    method: 'POST',
    path: '/transaction/sync-withdrawal-beneficiary-accounts',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalFund.report': {
    method: 'POST',
    path: '/transaction/withdrawal-type-provider-mid-report',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalFund.latestReport': {
    method: 'POST',
    path: '/withdrawal/latest-withdrawal-report',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalFund.sheetComparison': {
    method: 'POST',
    path: '/transaction/withdrawal-sheet-comparison-report',
    encryptRequest: true,
    decryptResponse: true,
  },
  /** Match sheet payout row → withdrawal txn (last4 / userName / ifscFirst4) */
  'withdrawals.matchTransaction': {
    method: 'POST',
    path: '/transaction/match-withdrawal-transaction',
    encryptRequest: false,
    decryptResponse: true,
  },

  // Withdrawal Consent page
  'withdrawalConsent.getAll': {
    method: 'POST',
    path: '/withdrawal-consent/getAll',
    encryptRequest: true,
    decryptResponse: true,
  },
  'withdrawalConsent.update': {
    method: 'POST',
    path: '/withdrawal-consent/update',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Fund Requests page
  'fundRequests.summary': {
    method: 'POST',
    path: '/SubAdmin/fund-request',
    encryptRequest: true,
    decryptResponse: true,
  },
  'fundRequests.coin': {
    method: 'POST',
    path: '/SubAdmin/fund-request-coin',
    encryptRequest: true,
    decryptResponse: true,
  },
  'fundRequests.coinDetail': {
    method: 'POST',
    path: '/coin/detail',
    encryptRequest: true,
    decryptResponse: true,
  },
  'fundRequests.withdrawalHold': {
    method: 'POST',
    path: '/SubAdmin/fund-request-withdrawal',
    encryptRequest: true,
    decryptResponse: true,
  },
  'fundRequests.depositWithdrawal': {
    method: 'POST',
    path: '/transaction/deposit-withdrawal',
    encryptRequest: true,
    decryptResponse: true,
  },
  'fundRequests.transactions': {
    method: 'POST',
    path: '/transaction/getAllTransaction',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Funds (gateway / MID / payin) — large date-range dumps need a longer timeout
  'funds.upiPaymentApproved': {
    method: 'POST',
    path: '/payinAccounts/upi-payment-approved',
    encryptRequest: true,
    decryptResponse: true,
    timeout: 180000,
  },
  'funds.allPayment': {
    method: 'POST',
    path: '/payinAccounts/all-payment',
    encryptRequest: true,
    decryptResponse: true,
    timeout: 180000,
  },
  // Laxmi Funds ApproveModal — plain body (not encrypted token)
  'funds.updateGateway': {
    method: 'POST',
    path: '/subAdmin/update-gateway',
    encryptRequest: false,
    decryptResponse: true,
  },

  // MID Groups (admin-panel Funds/MidGroups)
  'funds.midGroupsGet': {
    method: 'POST',
    path: '/payinAccounts/mid-groups/get',
    encryptRequest: true,
    decryptResponse: true,
  },
  'funds.midGroupsAddGroup': {
    method: 'POST',
    path: '/payinAccounts/mid-groups/add-group',
    encryptRequest: true,
    decryptResponse: true,
  },
  'funds.midGroupsRemoveGroup': {
    method: 'POST',
    path: '/payinAccounts/mid-groups/remove-group',
    encryptRequest: true,
    decryptResponse: true,
  },
  'funds.midGroupsAddMid': {
    method: 'POST',
    path: '/payinAccounts/mid-groups/add-mid',
    encryptRequest: true,
    decryptResponse: true,
  },
  'funds.midGroupsRemoveMid': {
    method: 'POST',
    path: '/payinAccounts/mid-groups/remove-mid',
    encryptRequest: true,
    decryptResponse: true,
  },
  'funds.midGroupsWhatsappAdd': {
    method: 'POST',
    path: '/payinAccounts/mid-groups/whatsapp-global-only/add',
    encryptRequest: true,
    decryptResponse: true,
  },
  'funds.midGroupsWhatsappRemove': {
    method: 'POST',
    path: '/payinAccounts/mid-groups/whatsapp-global-only/remove',
    encryptRequest: true,
    decryptResponse: true,
  },

  // Casino Top-up Balance
  'casinoTopup.get': {
    method: 'POST',
    path: '/change-percentage/qtech-topped-up-balance/get',
    encryptRequest: true,
    decryptResponse: true,
  },
  'casinoTopup.qtechRemaining': {
    method: 'POST',
    path: '/Qtech/topup-balance-remaining',
    encryptRequest: false,
    decryptResponse: true,
  },
  'casinoTopup.updateHistory': {
    method: 'POST',
    path: '/change-percentage/qtech-topped-up-balance/update-history',
    encryptRequest: true,
    decryptResponse: true,
  },
  'casinoTopup.addQtech': {
    method: 'POST',
    path: '/change-percentage/qtech-topped-up-balance/add',
    encryptRequest: true,
    decryptResponse: true,
  },
  'casinoTopup.addBetconstruct': {
    method: 'POST',
    path: '/change-percentage/betconstruct-topped-up-balance/add',
    encryptRequest: true,
    decryptResponse: true,
  },

  // WhatsApp inbox (admin-panel-domains WhatsappView)
  'whatsapp.getChatList': {
    method: 'POST',
    path: '/SubAdmin/get-whatsapp-chatlist',
    encryptRequest: true,
    decryptResponse: true,
  },
  'whatsapp.getCallbacks': {
    method: 'POST',
    path: '/Subadmin/get-whatsapp-statuscallbacks',
    encryptRequest: true,
    decryptResponse: true,
  },
  'whatsapp.sendExotel': {
    method: 'POST',
    path: '/subAdmin/send-exotel-whatsapp-message',
    encryptRequest: false,
    decryptResponse: false,
  },

  // Set Gateway Mid (admin-panel-domains WhatsappMid / gateway-upi)
  'whatsappMid.list': {
    method: 'GET',
    path: '/SubAdmin/get-all-gateway-upis',
    encryptRequest: false,
    decryptResponse: true,
  },
  'whatsappMid.create': {
    method: 'POST',
    path: '/SubAdmin/create-gateway-upi',
    encryptRequest: false,
    decryptResponse: true,
  },
  'whatsappMid.update': {
    method: 'POST',
    path: '/SubAdmin/update-gateway-upi',
    encryptRequest: false,
    decryptResponse: true,
  },
  'whatsappMid.delete': {
    method: 'POST',
    path: '/SubAdmin/delete-gateway-upi',
    encryptRequest: false,
    decryptResponse: true,
  },
  'whatsappMid.startType': {
    method: 'POST',
    path: '/SubAdmin/start-gateway-upi-type',
    encryptRequest: false,
    decryptResponse: true,
  },
  'whatsappMid.stopType': {
    method: 'POST',
    path: '/SubAdmin/stop-gateway-upi-type',
    encryptRequest: false,
    decryptResponse: true,
  },
  'whatsappMid.updateSkip': {
    method: 'POST',
    path: '/SubAdmin/update-gateway-upi-skip',
    encryptRequest: false,
    decryptResponse: true,
  },
  'depositProviders.distinctMids': {
    method: 'POST',
    path: '/payinAccounts/getAllDistinctMids',
    encryptRequest: false,
    decryptResponse: true,
  },

  // AAA Fraud Bet Report / Blacklisted Users (external nodeadmin host)
  'aaa.fraudBetsReport': {
    method: 'GET',
    path: 'https://nodeadmin.aaryapaar.exchange/api/v1/getFraudBetsReport',
    encryptRequest: false,
    decryptResponse: false,
  },
  'aaa.blacklistedUsers': {
    method: 'GET',
    path: 'https://nodeadmin.aaryapaar.exchange/api/v1/getBlacklistedUsers',
    encryptRequest: false,
    decryptResponse: false,
  },
};
