import React, { Fragment, useState } from "react";
import donationData from "../../content/donation.json";
import {
  Checkbox,
  Description,
  Dialog,
  DialogPanel,
  DialogTitle,
  Field,
  Fieldset,
  Input,
  Label,
  Radio,
  RadioGroup,
  Transition,
  TransitionChild,
} from "@headlessui/react";
import { useRazorpay } from "react-razorpay";

const TABS = [
  {
    id: "onetime",
    label: "One time",
    type: "One Time Donation",
    cta: "Continue with",
    frequencySuffix: "",
    tiers: donationData.onetime,
    initial: donationData.onetime[1],
  },
  {
    id: "monthly",
    label: "Monthly",
    type: "Monthly Membership",
    cta: "Continue with",
    frequencySuffix: " / month",
    tiers: donationData.monthly,
    initial: donationData.monthly[1],
  },
  {
    id: "annual",
    label: "Annual",
    type: "Annual Membership",
    cta: "Continue with",
    frequencySuffix: " / year",
    tiers: donationData.annual,
    initial: donationData.annual[0],
  },
];

const DEDICATION_TYPES = [
  "in honour of",
  "in memory of",
  "in celebration of",
  "in opposition to",
];

const STEPS = ["Choose amount", "Your details", "Review & pay"];

const toMembership = (tier, type) => ({ ...tier, type });

const formatINR = (amount) => {
  if (amount === "" || amount == null) return "";
  const n = Number(amount);
  return Number.isFinite(n) ? n.toLocaleString("en-IN") : "";
};

const DonateWidget = () => {
  const { Razorpay } = useRazorpay();
  const [isOpen, setIsOpen] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const createOrder = async (orderType) => {
    if (!["SUBS-PROXY", "ONETIME-PROXY"].includes(orderType)) {
      throw new Error('Invalid orderType. Must be either "SUBS-PROXY" or "ONETIME-PROXY"');
    }

    const fetchOrder = await fetch("/api/donate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: userDetails.name,
        email: userDetails.email,
        contact: userDetails.phone,
        pan: userDetails.pan,
        plan: currentMembership.plan_id,
        max_amount: currentMembership.amount * 100,
        type: orderType,
        frequency: currentMembership.frequency,
        address: {
          address_line1: userDetails.address,
          pincode: parseInt(userDetails.pincode),
        },
        source: window.location.search || window.location.pathname,
        ...(userDetails.dedicate && {
          dedication_type: userDetails.dedicationType,
          dedication_label: userDetails.dedicationName.trim(),
        }),
      }),
    });

    if (!fetchOrder.ok) {
      throw new Error("Unable to start the payment");
    }

    return fetchOrder.json();
  };

  const handlePayment = async () => {
    if (isProcessing) return;

    setIsProcessing(true);
    let options = {};
    try {
      if (currentMembership.frequency !== "onetime") {
        const sub = await createOrder("SUBS-PROXY");
        options = {
          key: "rzp_live_hjnqVr1bRh6gsb",
          subscription_id: sub.id,
          amount: currentMembership.amount * 100,
          name: "Donate",
          description: "Support the fight for Internet Freedom - " + currentMembership.name,
          prefill: { email: userDetails.email, contact: userDetails.phone },
          notes: { REFERENCE: sub.reference, EMAIL: userDetails.email },
          handler: handlePaymentResponse,
          theme: { color: "#CC7755" },
        };
      } else {
        const order = await createOrder("ONETIME-PROXY");
        options = {
          key: "rzp_live_hjnqVr1bRh6gsb",
          amount: currentMembership.amount * 100,
          currency: "INR",
          name: "Donate",
          description: "Support the fight for Internet Freedom",
          order_id: order.id,
          handler: handlePaymentResponse,
          prefill: {
            name: userDetails.name,
            email: userDetails.email,
            contact: userDetails.phone,
          },
          notes: { EMAIL: userDetails.email, REFERENCE: order.reference },
          theme: { color: "#CC7755" },
        };
      }

      const rzpay = new Razorpay(options);
      rzpay.open();
    } catch (error) {
      console.error("Donation payment could not be started", error);
      setIsSuccess(false);
      setPaymentMessage(
        "We couldn't start the payment. Please check your connection and try again."
      );
      setIsOpen(true);
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePaymentResponse = (res) => {
    if (res.razorpay_payment_id) {
      setIsSuccess(true);
      setPaymentMessage("Thank you for supporting Internet freedom.");
      setIsOpen(true);
      setCurrentStep(1);
    } else {
      setIsSuccess(false);
      setPaymentMessage(
        "Your payment could not be completed. No money has been taken. Please try again."
      );
      setIsOpen(true);
    }
  };

  const [currentStep, setCurrentStep] = useState(1);
  const [currentMembership, setCurrentMembership] = useState(() =>
    toMembership(TABS[0].initial, TABS[0].type)
  );
  const [userDetails, setUserDetails] = useState({
    name: "",
    pan: "",
    email: "",
    phone: "",
    address: "",
    pincode: "",
    dedicate: false,
    dedicationType: DEDICATION_TYPES[0],
    dedicationName: "",
  });

  const closeModal = () => setIsOpen(false);

  return (
    <>
      <div id="donate-widget" className="responsive-container -mt-48 w-full pb-8 sm:pb-12">
        <div className="overflow-clip rounded-2xl border border-white/[0.12] bg-bg-dark-grey text-[#F5F5F5] shadow-2xl shadow-black/40">
          <StepHeader currentStep={currentStep} />
          <div className="p-5 sm:p-8">
            {currentStep === 1 && (
              <TierSelection
                setCurrentStep={setCurrentStep}
                setCurrentMembership={setCurrentMembership}
                currentMembership={currentMembership}
              />
            )}
            {currentStep === 2 && (
              <PersonalInfo
                setCurrentStep={setCurrentStep}
                currentMembership={currentMembership}
                userDetails={userDetails}
                setUserDetails={setUserDetails}
              />
            )}
            {currentStep === 3 && (
              <Confirmation
                setCurrentStep={setCurrentStep}
                currentMembership={currentMembership}
                userDetails={userDetails}
                handlePayment={handlePayment}
                isProcessing={isProcessing}
              />
            )}
          </div>
        </div>
        <p className="mt-5 px-5 text-[13px] leading-5 text-[#A3A3A3] sm:px-8">
          All donations to IFF are 50% tax deductible under Section 80G of the
          Income Tax Act
        </p>
      </div>
      <Transition appear show={isOpen} as={Fragment}>
        <Dialog as="div" className="relative z-10" onClose={closeModal}>
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black/40" />
          </TransitionChild>
          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4 text-center">
              <TransitionChild
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <DialogPanel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
                  <DialogTitle as="h3" className="text-lg font-medium leading-6 text-gray-900">
                    {isSuccess ? "Donation Successful" : "Donation Failed"}
                  </DialogTitle>
                  <div className="mt-2">
                    <p className="text-sm text-gray-500" aria-live="polite">
                      {paymentMessage}
                    </p>
                  </div>
                  <div className="mt-4">
                    <button type="button" className="btn-secondary" onClick={closeModal}>
                      {isSuccess ? "Continue" : "Close"}
                    </button>
                  </div>
                </DialogPanel>
              </TransitionChild>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  );
};

const CheckIcon = ({ className = "h-3.5 w-3.5" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
    />
  </svg>
);

const ShieldIcon = ({ className = "h-4 w-4" }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

const ArrowLeftIcon = () => (
  <svg
    className="h-4 w-4"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M19 12H5" />
    <path d="M12 19l-7-7 7-7" />
  </svg>
);

function StepHeader({ currentStep }) {
  return (
    <nav
      aria-label="Donation steps"
      className="border-b border-white/[0.06] px-5 py-4 sm:px-8"
    >
      <ol className="flex items-center">
        {STEPS.map((title, i) => {
          const id = i + 1;
          const done = id < currentStep;
          const current = id === currentStep;
          return (
            <li
              key={title}
              className={`flex min-w-0 ${id < STEPS.length ? "flex-1" : "flex-none"}`}
              aria-current={current ? "step" : undefined}
            >
              <span className="flex items-center gap-2.5">
                {done ? (
                  <span className="flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full border-[1.5px] border-iff-orange">
                    <CheckIcon className="h-3 w-3 text-iff-orange" />
                  </span>
                ) : (
                  <span
                    className={`flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      current
                        ? "bg-iff-orange text-bg-black"
                        : "border border-[#4A4A4A] text-[#8A8A8A]"
                    }`}
                  >
                    {id}
                  </span>
                )}
                <span
                  className={`hidden text-[13px] tracking-[0.04em] sm:inline ${
                    current
                      ? "font-semibold uppercase text-[#C0C0C0]"
                      : done
                        ? "font-medium uppercase text-[#8A8A8A]"
                        : "font-medium uppercase text-[#6E6E6E]"
                  }`}
                >
                  {title}
                </span>
              </span>
              {id < STEPS.length ? (
                <span
                  className={`ml-4 mr-4 h-px flex-1 self-center ${
                    done ? "bg-iff-orange" : "bg-[#3A3A3A]"
                  }`}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex flex-col gap-3 sm:hidden">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] font-bold uppercase tracking-[0.04em] text-[#F5F5F5]">
            {STEPS[currentStep - 1]}
          </span>
          <span className="text-[13px] tabular-nums text-[#8A8A8A]">
            {currentStep} of {STEPS.length}
          </span>
        </div>
        <span className="h-[3px] rounded-full bg-[#2E2E2E]">
          <span
            className="block h-[3px] rounded-full bg-iff-orange"
            style={{ width: `${(currentStep * 100) / STEPS.length}%` }}
          />
        </span>
      </div>
    </nav>
  );
}

function DonationStrip({ membership, onEdit }) {
  const isMembership = membership.frequency !== "onetime";
  const period = membership.frequency === "monthly" ? "Monthly" : "Annual";
  return (
    <div className="flex flex-col gap-3 rounded-[10px] bg-bg-black px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#A3A3A3]">
          Your donation
        </p>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="text-[13px] font-bold text-iff-orange hover:text-iff-orange/80"
          >
            Change
          </button>
        )}
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          {isMembership && (
            <span className="text-[15px] font-bold leading-5 text-[#F5F5F5]">
              {membership.name}
            </span>
          )}
          <span
            className={
              isMembership
                ? "text-[13px] leading-5 text-[#A3A3A3]"
                : "text-[15px] font-bold text-[#F5F5F5]"
            }
          >
            {isMembership ? `${period} membership` : "One time donation"}
          </span>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-xl font-bold leading-6 tabular-nums tracking-[-0.01em] text-[#F5F5F5]">
            <span className="text-[#A3A3A3]">₹</span> {formatINR(membership.amount)}
          </span>
          {isMembership && (
            <span className="text-[13px] leading-5 text-[#A3A3A3]">
              per {membership.frequency === "monthly" ? "month" : "year"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

const primaryButton =
  "flex h-[52px] w-full items-center justify-center rounded-[10px] bg-iff-orange px-6 text-base font-bold text-bg-black transition-colors hover:bg-iff-orange/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F5] focus-visible:ring-offset-2 focus-visible:ring-offset-bg-dark-grey disabled:opacity-60";

const backButton =
  "flex items-center justify-center gap-2 self-center py-2 text-sm font-bold text-[#A3A3A3] hover:text-[#F5F5F5] sm:self-auto sm:px-2";

const fieldInput =
  "mt-2 block h-12 w-full rounded-[10px] border border-[#3A3A3A] bg-[#2A2A2A] px-3.5 text-[15px] text-[#F5F5F5] placeholder:text-[14px] placeholder:text-[#7A7A7A] focus:border-iff-orange focus:outline-none focus-visible:ring-2 focus-visible:ring-iff-orange";

const TierSelection = ({ setCurrentStep, currentMembership, setCurrentMembership }) => {
  const [amountError, setAmountError] = useState("");
  const [frequency, setFrequency] = useState(
    TABS.find((t) => t.id === currentMembership.frequency)?.id ?? TABS[0].id
  );

  const tab = TABS.find((t) => t.id === frequency);
  const isOneTime = frequency === "onetime";
  const hasAmount = Number(currentMembership.amount) > 0;

  const goNext = () => {
    const amount = Number(currentMembership.amount);
    if (!Number.isInteger(amount) || amount < 100) {
      setAmountError("Please choose or enter a donation of at least ₹100.");
      return;
    }
    if (amount % 50 !== 0) {
      setAmountError("⚠️ Please enter the custom amount in multiples of ₹50.");
      return;
    }
    setAmountError("");
    setCurrentStep(2);
  };

  return (
    <div className="flex flex-col">
      <FrequencyTabs
        frequency={frequency}
        setFrequency={setFrequency}
        setCurrentMembership={setCurrentMembership}
        clearError={() => setAmountError("")}
      />
      <div className="mt-7 sm:mt-8">
        <TierPicker
          tab={tab}
          membership={currentMembership}
          isOneTime={isOneTime}
          onChange={(tier) => {
            setAmountError("");
            setCurrentMembership(toMembership(tier, tab.type));
          }}
        />
      </div>
      <div className="mt-7 flex flex-col gap-4 sm:mt-8">
        {amountError && (
          <p className="text-sm text-red-300" role="alert">
            {amountError}
          </p>
        )}
        <button type="button" className={primaryButton} onClick={goNext}>
          {tab.cta}
          {hasAmount ? ` ₹${formatINR(currentMembership.amount)}${tab.frequencySuffix}` : ""}
        </button>
      </div>
    </div>
  );
};

function FrequencyTabs({ frequency, setFrequency, setCurrentMembership, clearError }) {
  return (
    <div role="tablist" aria-label="Donation frequency" className="flex w-full gap-1 rounded-xl bg-bg-black p-1">
      {TABS.map((tab) => {
        const selected = tab.id === frequency;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => {
              if (selected) return;
              setFrequency(tab.id);
              clearError();
              setCurrentMembership(toMembership(tab.initial, tab.type));
            }}
            className={`flex flex-1 items-center justify-center whitespace-nowrap rounded-[10px] px-4 py-2 text-[13px] font-bold tracking-[0.02em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-iff-orange ${
              selected
                ? "bg-[#2A2A2A] text-[#F5F5F5]"
                : "text-[#8A8A8A] hover:text-[#C0C0C0]"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function TierPicker({ tab, membership, isOneTime, onChange }) {
  const selectedKey = isOneTime ? membership.amount : membership.plan_id;
  const perkTier = isOneTime
    ? membership
    : [...tab.tiers].reverse().find((t) => t.plan_id === selectedKey);
  const perks = perkTier?.perks ?? [];
  const customAmount = membership.name === "Custom amount" ? membership.amount : "";
  const isCustom = membership.name === "Custom amount";
  const hasAmount = Number(membership.amount) > 0;
  const tierGrid =
    tab.tiers.length === 2
      ? "grid grid-cols-2 gap-3"
      : "grid grid-cols-2 gap-3 sm:grid-cols-3";
  const perkGrid =
    perks.length === 1
      ? "grid grid-cols-1 gap-y-3"
      : perks.length === 2
        ? "grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 sm:justify-items-center"
        : "grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[repeat(2,max-content)] sm:justify-around lg:grid-cols-[repeat(3,max-content)]";

  return (
    <div className="flex flex-col gap-5">
      <RadioGroup
        aria-label="Donation amount"
        value={selectedKey}
        onChange={(value) => {
          const tier = tab.tiers.find((t) => (isOneTime ? t.amount : t.plan_id) === value);
          if (tier) onChange(tier);
        }}
        className={tierGrid}
      >
        {tab.tiers.map((tier) => {
          const key = isOneTime ? tier.amount : tier.plan_id;
          const checked = key === selectedKey && !isCustom;
          return (
            <Radio
              key={key}
              value={key}
              className={`relative flex min-h-[92px] min-w-0 cursor-pointer flex-row items-center justify-center rounded-xl border-2 px-3 py-4 text-center transition-colors sm:min-h-[112px] data-focus:outline-none focus-visible:ring-2 focus-visible:ring-iff-orange ${
                checked
                  ? "border-iff-orange bg-[#3A2A22]"
                  : "border-[#333333] bg-[#232323] hover:border-[#4A4A4A]"
              }`}
            >
              {isOneTime ? (
                <Label
                  as="span"
                  className="text-[20px] font-bold tabular-nums leading-6 tracking-[-0.01em] text-[#F5F5F5] sm:text-[30px] sm:leading-[36px]"
                >
                  <span className="text-[#A3A3A3]">₹</span> {formatINR(tier.amount)}
                </Label>
              ) : (
                <span className="flex min-w-0 flex-col items-center gap-2 text-center">
                  <Label
                    as="span"
                    className="text-[13px] font-medium leading-[18px] text-[#A3A3A3] sm:text-sm sm:leading-5"
                  >
                    {tier.name}
                  </Label>
                  <span className="flex flex-col items-center sm:block">
                    <span className="text-[22px] font-bold leading-[26px] tabular-nums tracking-[-0.01em] text-[#F5F5F5] sm:text-[28px] sm:leading-[34px]">
                      <span className="text-[#A3A3A3]">₹</span> {formatINR(tier.amount)}
                    </span>
                    <span className="text-[11px] leading-4 text-[#A3A3A3] sm:text-[13px] sm:leading-normal">
                      {tab.frequencySuffix}
                    </span>
                  </span>
                </span>
              )}
              {checked && (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-iff-orange"
                >
                  <CheckIcon className="h-3 w-3 text-bg-black" />
                </span>
              )}
            </Radio>
          );
        })}
      </RadioGroup>
      {isOneTime && (
        <Field className="flex flex-col gap-2">
          <Label className="text-[13px] font-bold text-[#A3A3A3]">Custom amount</Label>
          <div
            className={`flex h-[60px] items-center justify-between rounded-xl border-2 bg-[#232323] px-4 focus-within:border-iff-orange sm:px-[18px] ${
              isCustom && hasAmount ? "border-iff-orange" : "border-[#333333]"
            }`}
          >
            <span className="flex flex-col gap-px" aria-hidden="true">
              <span className="text-lg font-bold leading-5 text-[#A3A3A3]">₹</span>
              <span className="text-[11px] font-bold tracking-[0.04em] text-[#A3A3A3]">INR</span>
            </span>
            <Input
              type="number"
              inputMode="numeric"
              min="100"
              step="50"
              placeholder="0"
              aria-label="Custom donation amount in Indian rupees"
              value={customAmount}
              onChange={(e) =>
                onChange({
                  name: "Custom amount",
                  amount: e.target.value,
                  frequency: "onetime",
                  perks: [],
                })
              }
              className="w-full bg-transparent pl-3 text-right text-[28px] font-bold leading-8 tabular-nums tracking-[-0.01em] text-[#F5F5F5] placeholder:text-[#7A7A7A] focus:outline-none [color-scheme:dark]"
            />
          </div>
        </Field>
      )}
      {perks.length > 0 && (
        <div aria-live="polite" className="-mt-1 flex flex-col gap-1.5">
          <p className="px-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8A8A8A] sm:px-5">
            Perks included
          </p>
          <div className="rounded-xl bg-[#2A2A2A] px-4 py-4 sm:px-5">
            <ul className={perkGrid}>
              {perks.map((perk) => (
                <li key={perk} className="flex items-center gap-3 text-[14px] text-[#D4D4D4]">
                  <span className="flex h-[26px] w-[26px] flex-shrink-0 items-center justify-center">
                    <CheckIcon className="h-[20px] w-[20px] text-iff-orange" />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

const FIELDS = [
  {
    group: "Personal",
    fields: [
      { name: "name", label: "Name", type: "text", autoComplete: "name", placeholder: "Enter your full name" },
      { name: "pan", label: "PAN", type: "text", inputMode: "text", autoCapitalize: "characters", autoCorrect: "off", spellCheck: false, maxLength: 10, placeholder: "ABCDE1234F" },
    ],
  },
  {
    group: "Contact",
    fields: [
      { name: "email", label: "Email", type: "email", inputMode: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, autoComplete: "email", placeholder: "name@example.com" },
      { name: "phone", label: "Phone", type: "tel", inputMode: "tel", maxLength: 10, autoComplete: "tel", placeholder: "98765 43210" },
    ],
  },
  {
    group: "Address",
    fields: [
      { name: "address", label: "Address", type: "text", autoComplete: "street-address", placeholder: "Street address" },
      { name: "pincode", label: "Pincode", type: "text", inputMode: "numeric", maxLength: 6, autoComplete: "postal-code", placeholder: "110001" },
    ],
  },
];

function FieldError({ message }) {
  return (
    <Description className="mt-1 text-sm text-red-300" role="alert">
      {message}
    </Description>
  );
}

const PersonalInfo = ({ setCurrentStep, currentMembership, userDetails, setUserDetails }) => {
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setUserDetails((details) => ({
      ...details,
      [name]: name === "pan" ? value.toUpperCase() : value,
    }));
    setErrors((currentErrors) => ({ ...currentErrors, [name]: "" }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    const { name, pan, email, phone, address, pincode } = userDetails;
    const { dedicate, dedicationName } = userDetails;
    if (!name.trim()) nextErrors.name = "Please enter your full name.";
    if (!/^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/.test(pan)) nextErrors.pan = "Please enter a valid 10-character PAN.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) nextErrors.email = "Please enter a valid email address.";
    if (!/^[0-9]{10}$/.test(phone)) nextErrors.phone = "Please enter a 10-digit phone number.";
    if (!address.trim()) nextErrors.address = "Please enter your address.";
    if (!/^[0-9]{6}$/.test(pincode)) nextErrors.pincode = "Please enter a 6-digit pincode.";
    if (dedicate && !dedicationName.trim()) nextErrors.dedicationName = "Please enter a name or description for this dedication.";
    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      e.target.querySelector(`[name="${firstError}"]`)?.focus();
      return;
    }
    setCurrentStep(3);
  };

  return (
    <form className="flex flex-col gap-5 sm:gap-6" onSubmit={handleSubmit} noValidate>
      <DonationStrip membership={currentMembership} onEdit={() => setCurrentStep(1)} />
      <Fieldset aria-label="Your details" className="m-0 min-w-0 border-0 p-0 px-4">
        <div className="flex flex-col gap-9">
          {FIELDS.map(({ group, fields }) => (
            <div key={group} role="group" aria-label={group} className="flex flex-col gap-3">
              <p className="text-[14px] font-semibold uppercase tracking-[0.08em] text-[#B0B0B0]">
                {group}
              </p>
              <div className="flex flex-col gap-4 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-5">
                {fields.map(({ name, label, hint, ...props }) => (
                  <Field key={name} className="flex flex-col">
                    <Label className="text-[13px] font-medium text-[#8E8E8E]">
                      {label}
                      {hint && <span className="text-[#7A7A7A]"> · {hint}</span>}
                    </Label>
                    <Input
                      {...props}
                      name={name}
                      onChange={handleChange}
                      value={userDetails[name]}
                      required
                      invalid={!!errors[name]}
                      className={fieldInput}
                    />
                    {errors[name] && <FieldError message={errors[name]} />}
                  </Field>
                ))}
              </div>
            </div>
          ))}
          <div role="group" aria-label="Dedication" className="flex flex-col gap-3">
            <Checkbox
              checked={userDetails.dedicate}
              onChange={(checked) => {
                setUserDetails((details) => ({ ...details, dedicate: checked }));
                setErrors((currentErrors) => ({ ...currentErrors, dedicationName: "" }));
              }}
              className="group mt-1 flex items-center gap-2.5 text-[13px] font-medium text-[#C0C0C0] focus-visible:outline-none"
            >
              <span
                aria-hidden="true"
                className="flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[4px] border border-[#4A4A4A] bg-transparent group-data-checked:border-iff-orange group-data-checked:bg-iff-orange group-focus-visible:ring-2 group-focus-visible:ring-iff-orange group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-bg-dark-grey"
              >
                <CheckIcon className="h-3 w-3 text-bg-black opacity-0 group-data-checked:opacity-100" />
              </span>
              Dedicate this donation
            </Checkbox>
            {userDetails.dedicate && (
              <div className="grid items-start gap-x-6 gap-y-3 border-l-2 border-[#3A3A3A] pl-4 sm:grid-cols-2">
                <Field className="flex min-w-0 flex-col">
                  <Label htmlFor="dedicationType" className="mb-2 text-[13px] font-medium text-[#8E8E8E]">
                    This donation is
                  </Label>
                  <select
                    id="dedicationType"
                    name="dedicationType"
                    value={userDetails.dedicationType}
                    onChange={handleChange}
                    className={`${fieldInput} mt-0 [color-scheme:dark]`}
                  >
                    {DEDICATION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field className="flex min-w-0 flex-col">
                  <Label htmlFor="dedicationName" className="mb-2 text-[13px] font-medium text-[#8E8E8E]">
                    Name or description <span className="text-[#7A7A7A]">(required)</span>
                  </Label>
                  <Input
                    id="dedicationName"
                    name="dedicationName"
                    value={userDetails.dedicationName}
                    onChange={handleChange}
                    maxLength={200}
                    required={userDetails.dedicate}
                    invalid={!!errors.dedicationName}
                    className={`${fieldInput} mt-0`}
                  />
                  {errors.dedicationName && <FieldError message={errors.dedicationName} />}
                </Field>
              </div>
            )}
          </div>
        </div>
      </Fieldset>
      <div className="flex flex-col gap-3 px-4 sm:flex-row-reverse sm:items-center sm:justify-between">
        <button className={`${primaryButton} sm:w-auto sm:px-8`} type="submit">
          Continue to review
        </button>
        <button className={backButton} type="button" onClick={() => setCurrentStep(1)}>
          <ArrowLeftIcon />
          Back
        </button>
      </div>
    </form>
  );
};

const Confirmation = ({ setCurrentStep, currentMembership, userDetails, handlePayment, isProcessing }) => {
  const details = [
    ["Name", userDetails.name],
    ["PAN", userDetails.pan],
    ["Email", userDetails.email],
    ["Phone", userDetails.phone],
    ["Address", userDetails.address],
    ["Pincode", userDetails.pincode],
    ...(userDetails.dedicate
      ? [["Dedication", `${userDetails.dedicationType.charAt(0).toUpperCase() + userDetails.dedicationType.slice(1)} — ${userDetails.dedicationName.trim()}`]]
      : []),
  ];

  const isMembership = currentMembership.frequency !== "onetime";
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="flex flex-col gap-1">
        {isMembership ? (
          <>
            <p className="text-xl font-bold text-[#F5F5F5]">
              {currentMembership.name}
            </p>
            <p className="text-[13px] text-[#A3A3A3]">
              {currentMembership.type}
            </p>
          </>
        ) : (
          <p className="text-xl font-bold text-[#F5F5F5]">
            {currentMembership.type}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <dl className="flex flex-1 flex-col">
          {details.map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline gap-4 py-3"
            >
              <dt className="w-[72px] flex-shrink-0 text-[13px] font-bold text-[#8A8A8A]">{label}</dt>
              <dd className="min-w-0 flex-1 break-words text-[15px] leading-5 text-[#F5F5F5]">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-5 lg:w-[300px] lg:flex-shrink-0">
          <div className="flex flex-col gap-4 rounded-xl bg-bg-black p-5 lg:p-6">
            <div className="flex flex-col items-center text-center">
              <span className="flex items-baseline justify-center gap-2 text-[32px] font-bold leading-9 tabular-nums tracking-[-0.01em] text-[#F5F5F5]">
                <span className="self-center text-[13px] font-semibold tracking-[0.04em] text-[#A3A3A3]">INR</span>
                <span>₹ {formatINR(currentMembership.amount)}</span>
                {isMembership && (
                  <span className="text-[13px] font-normal tracking-normal text-[#A3A3A3]">
                    per {currentMembership.frequency === "monthly" ? "month" : "year"}
                  </span>
                )}
              </span>
            </div>
            <button
              className={primaryButton}
              type="button"
              onClick={handlePayment}
              disabled={isProcessing}
            >
              {isProcessing ? "Starting payment..." : "Pay now"}
            </button>
          </div>
          <button className="flex items-center justify-center gap-2 self-center py-2 text-sm font-bold text-[#8A8A8A] hover:text-[#F5F5F5]" type="button" onClick={() => setCurrentStep(2)}>
            <ArrowLeftIcon />
            Back to details
          </button>
        </div>
      </div>
    </div>
  );
};

export default DonateWidget;
