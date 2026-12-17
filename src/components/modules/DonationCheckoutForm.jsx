"use client";

import { PAYMENT_CHANNELS } from "@/data/paymentChannels";
import { NominalPresetsPicker } from "@/components/donation/NominalPresetsPicker";
import { PaymentChannelPicker } from "@/components/donation/PaymentChannelPicker";
import { DonorIdentitySection } from "@/components/donation/DonorIdentitySection";
import { DonationCheckoutSummary } from "@/components/donation/DonationCheckoutSummary";
import { PendingInvoiceDialog } from "@/components/donation/PendingInvoiceDialog";
import { useDonationCheckout, NOMINAL_PRESETS } from "./useDonationCheckout";

export function DonationCheckoutForm({ campaign, initialAmount = 50000, initialPrayer = "" }) {
  const {
    isAuthChecking,
    isLoggedIn,
    amount,
    isCustomMode,
    customAmountInput,
    isAnonymous,
    setIsAnonymous,
    donorName,
    setDonorName,
    donorPhone,
    setDonorPhone,
    donorEmail,
    setDonorEmail,
    isEmailLocked,
    errors,
    setErrors,
    amountError,
    prayer,
    setPrayer,
    selectedChannelId,
    setSelectedChannelId,
    channelLimits,
    handleCustomInputBlur,
    isSubmitting,
    isRedirecting,
    hasExistingPrayer,
    selectedChannel,
    adminFee,
    totalPayment,
    handlePresetClick,
    handleCustomModeClick,
    handleCustomInputChange,
    handlePrayerChange,
    handleSubmit,
    pendingInvoiceModal,
    setPendingInvoiceModal,
    isCancellingOldInvoice,
    handleContinueExistingInvoice,
    handleCreateNewAfterCancel,
    isZakat,
    turnstileToken,
    setTurnstileToken,
    turnstileRef,
  } = useDonationCheckout({ campaign, initialAmount, initialPrayer });

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-7 space-y-4">
        <NominalPresetsPicker
          presets={NOMINAL_PRESETS}
          amount={amount}
          isCustomMode={isCustomMode}
          customAmountInput={customAmountInput}
          onPresetClick={handlePresetClick}
          onCustomModeClick={handleCustomModeClick}
          onCustomInputChange={handleCustomInputChange}
          onCustomInputBlur={handleCustomInputBlur}
          channelLimits={channelLimits}
          error={amountError}
          isZakat={isZakat}
        />

        <PaymentChannelPicker
          channels={PAYMENT_CHANNELS}
          selectedChannelId={selectedChannelId}
          onSelectChannel={setSelectedChannelId}
        />

        <DonorIdentitySection
          isAnonymous={isAnonymous}
          setIsAnonymous={setIsAnonymous}
          donorName={donorName}
          setDonorName={setDonorName}
          donorPhone={donorPhone}
          setDonorPhone={setDonorPhone}
          donorEmail={donorEmail}
          setDonorEmail={setDonorEmail}
          isEmailLocked={isEmailLocked}
          errors={errors}
          setErrors={setErrors}
          prayer={prayer}
          setPrayer={setPrayer}
          onPrayerChange={handlePrayerChange}
          hasExistingPrayer={hasExistingPrayer}
          isZakat={isZakat}
          isLoggedIn={isLoggedIn}
        />
      </div>

      <DonationCheckoutSummary
        campaign={campaign}
        amount={amount}
        selectedChannel={selectedChannel}
        adminFee={adminFee}
        totalPayment={totalPayment}
        isSubmitting={isSubmitting}
        isRedirecting={isRedirecting}
        isZakat={isZakat}
        turnstileToken={turnstileToken}
        setTurnstileToken={setTurnstileToken}
        turnstileRef={turnstileRef}
      />

      <PendingInvoiceDialog
        isOpen={pendingInvoiceModal.isOpen}
        onClose={() => setPendingInvoiceModal({ isOpen: false, invoice: null })}
        existingInvoice={pendingInvoiceModal.invoice}
        onContinueExisting={handleContinueExistingInvoice}
        onCreateNew={handleCreateNewAfterCancel}
        isCancelling={isCancellingOldInvoice}
      />
    </form>
  );
}
