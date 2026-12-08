import React, { Fragment, useState } from "react";
import donationData from "../../content/donation.json";
import {
  Description,
  Dialog,
  DialogPanel,
  DialogTitle,
  Field,
  Fieldset,
  Input,
  Label,
  Legend,
  Radio,
  RadioGroup,
  Tab,
  TabGroup,
  TabList,
  TabPanel,
  TabPanels,
  Transition,
  TransitionChild,
} from "@headlessui/react";
import { useRazorpay } from "react-razorpay";

const TABS = [
  {
    id: "onetime",
    label: "One time",
    type: "One Time Donation",
    tiers: donationData.onetime,
    initial: donationData.onetime[1],
  },
  {
    id: "monthly",
    label: "Monthly",
    type: "Monthly Membership",
    tiers: donationData.monthly,
    initial: donationData.monthly[0],
  },
  {
    id: "annual",
    label: "Annual",
    type: "Annual Membership",
    tiers: donationData.annual,
    initial: donationData.annual[0],
  },
];

const toMembership = (tier, type) => ({ ...tier, type });

const DonateWidget = () => {
  const { Razorpay } = useRazorpay();
  const [isOpen, setIsOpen] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const createOrder = async (orderType) => {
    if (!['SUBS-PROXY', 'ONETIME-PROXY'].includes(orderType)) {
      throw new Error('Invalid orderType. Must be either "SUBS-PROXY" or "ONETIME-PROXY"');
    }

    const fetchOrder = await fetch(
      '/api/donate',
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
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
        }),
      }
    );

    if (!fetchOrder.ok) {
      throw new Error("Unable to start the payment");
    }

    const order = await fetchOrder.json();
    return order;
  };


  const handlePayment = async () => {
    if (isProcessing) return;

    setIsProcessing(true);
    let options = {};
    try {
      if (currentMembership.frequency !== "onetime") {
        // handle subscription donations
        const sub = await createOrder('SUBS-PROXY');

        options = {
          key: "rzp_live_hjnqVr1bRh6gsb",
          subscription_id: sub.id,
          amount: currentMembership.amount * 100,
          name: "Donate",
          description:
            "Support the fight for Internet Freedom - " + currentMembership.name,
          prefill: {
            email: userDetails.email,
            contact: userDetails.phone,
          },
          notes: {
            REFERENCE: sub.reference,
            EMAIL: userDetails.email,
          },
          handler: (res) => {
            handlePaymentResponse(res);
          },
          theme: {
            color: "#CC7755",
          },
        };
      } else {
        // handle one time donations
        const order = await createOrder('ONETIME-PROXY');

        options = {
          key: "rzp_live_hjnqVr1bRh6gsb",
          amount: currentMembership.amount * 100,
          currency: "INR",
          name: "Donate",
          description: "Support the fight for Internet Freedom",
          order_id: order.id,
          handler: (res) => {
            handlePaymentResponse(res);
          },
          prefill: {
            name: userDetails.name,
            email: userDetails.email,
            contact: userDetails.phone,
          },
          notes: {
            EMAIL: userDetails.email,
            REFERENCE: order.reference,
          },
          theme: {
            color: "#CC7755",
          },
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

  const steps = [
    {
      id: 1,
      title: "Choose Tier",
    },
    {
      id: 2,
      title: "Personal Info",
    },
    {
      id: 3,
      title: "Confirmation",
    },
  ];

  const [currentStep, setCurrentStep] = useState(1);
  const [currentMembership, setCurrentMembership] = useState(() =>
    toMembership(TABS[1].initial, TABS[1].type)
  );
  const [userDetails, setUserDetails] = useState({
    name: "",
    pan: "",
    email: "",
    phone: "",
    address: "",
    pincode: "",
  });

  const closeModal = () => {
    setIsOpen(false);
  };

  return (
    <>
      <div id="donate-widget" className="responsive-container -mt-48 w-full">
        <div className="overflow-clip rounded-xl border border-white/10 bg-bg-dark-grey text-gray-300">
          <Steps
            steps={steps}
            currentStep={currentStep}
            setCurrentStep={setCurrentStep}
          />
          <div className="p-6 sm:p-8">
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
        <p className="mt-4 text-xs text-gray-400">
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
                  <DialogTitle
                    as="h3"
                    className="text-lg font-medium leading-6 text-gray-900"
                  >
                    {isSuccess ? "Donation Successful" : "Donation Failed"}
                  </DialogTitle>
                  <div className="mt-2">
                    <p className="text-sm text-gray-500" aria-live="polite">
                      {paymentMessage}
                    </p>
                  </div>

                  <div className="mt-4">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={closeModal}
                    >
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

const formatINR = (amount) => {
  if (amount === "" || amount == null) return "";
  const n = Number(amount);
  return Number.isFinite(n) ? n.toLocaleString("en-IN") : "";
};

const inputClass =
  "block w-full rounded-md border-0 bg-bg-light-grey py-3 pl-4 text-base text-white placeholder:text-gray-400 focus:bg-[#3E3E3E] focus:outline-none focus-visible:ring-2 focus-visible:ring-iff-orange";

const CheckIcon = ({ className }) => (
  <svg
    className={className}
    fill="currentColor"
    viewBox="0 0 20 20"
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
    />
  </svg>
);

function Steps({ steps, currentStep, setCurrentStep }) {
  return (
    <nav
      aria-label="Donation steps"
      className="border-b border-white/10 bg-white/5 px-6 py-4"
    >
      <ol className="flex flex-wrap items-center gap-x-8 gap-y-2">
        {steps.map((step) => {
          const done = step.id < currentStep;
          const current = step.id === currentStep;
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => done && setCurrentStep(step.id)}
                disabled={!done}
                aria-current={current ? "step" : undefined}
                className={`flex items-center gap-2 text-sm ${current
                  ? "font-medium text-white"
                  : done
                    ? "text-gray-300 hover:text-white"
                    : "text-body-grey"
                  } ${done ? "cursor-pointer" : "cursor-default"}`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${done || current
                    ? "bg-iff-orange text-white"
                    : "border border-body-grey text-body-grey"
                    }`}
                >
                  {done ? <CheckIcon className="h-3.5 w-3.5" /> : step.id}
                </span>
                {step.title}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Summary({ membership, children }) {
  const { type, name, amount, frequency } = membership;
  return (
    <aside className="w-full rounded-lg bg-bg-light-grey p-6 lg:w-1/4">
      <p className="text-xs font-medium uppercase tracking-wider text-body-grey">
        {type}
      </p>
      {frequency !== "onetime" && (
        <p className="mt-1 text-sm text-gray-300">{name}</p>
      )}
      <p className="mt-3 text-4xl font-semibold tabular-nums text-white">
        ₹{formatINR(amount)}
        {frequency === "monthly" && (
          <span className="ml-1 text-sm font-normal text-body-grey">/ month</span>
        )}
        {frequency === "annual" && (
          <span className="ml-1 text-sm font-normal text-body-grey">/ year</span>
        )}
      </p>
      <div className="mt-6 space-y-3">{children}</div>
    </aside>
  );
}

const BackButton = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full py-2 text-sm text-body-grey hover:text-white"
  >
    Back
  </button>
);

const PerkList = ({ perks }) => (
  <ul className="mt-4 space-y-3">
    {perks.map((perk) => (
      <li key={perk} className="flex items-center gap-3 text-gray-300">
        <CheckIcon className="h-5 w-5 shrink-0 text-iff-orange" />
        <span>{perk}</span>
      </li>
    ))}
  </ul>
);

const TierSelection = ({
  setCurrentStep,
  currentMembership,
  setCurrentMembership,
}) => {
  const [amountError, setAmountError] = useState("");

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-center">
      <div className="lg:w-3/4">
        <Tabs setCurrentMembership={setCurrentMembership} />
      </div>
      <Summary membership={currentMembership}>
        <button
          className="btn w-full py-3"
          type="button"
          onClick={() => {
            const amount = Number(currentMembership.amount);
            if (!Number.isInteger(amount) || amount < 100) {
              setAmountError("Please choose or enter a donation of at least ₹100.");
              return;
            }
            setAmountError("");
            setCurrentStep(2);
          }}
        >
          Next
        </button>
        {amountError && (
          <p className="text-center text-sm text-red-300" role="alert">
            {amountError}
          </p>
        )}
      </Summary>
    </div>
  );
};

function Tabs({ setCurrentMembership }) {
  const [selections, setSelections] = useState(() =>
    Object.fromEntries(TABS.map((tab) => [tab.id, tab.initial]))
  );

  const select = (tab, tier) => {
    setSelections((current) => ({ ...current, [tab.id]: tier }));
    setCurrentMembership(toMembership(tier, tab.type));
  };

  return (
    <TabGroup
      defaultIndex={1}
      onChange={(index) => {
        const tab = TABS[index];
        setCurrentMembership(toMembership(selections[tab.id], tab.type));
      }}
    >
      <TabList
        aria-label="Donation frequency"
        className="flex border-b border-white/10"
      >
        {TABS.map((tab) => (
          <Tab
            key={tab.id}
            className="-mb-px flex-1 border-b-2 px-4 py-3 text-sm font-medium text-body-grey hover:text-gray-300 data-selected:border-iff-orange data-selected:text-white data-focus:outline-none data-focus:ring-2 data-focus:ring-iff-orange"
          >
            {tab.label}
          </Tab>
        ))}
      </TabList>
      <TabPanels className="pt-6">
        {TABS.map((tab) => (
          <TabPanel key={tab.id}>
            <TierPicker
              tiers={tab.tiers}
              type={tab.type}
              selected={selections[tab.id]}
              onChange={(tier) => select(tab, tier)}
            />
          </TabPanel>
        ))}
      </TabPanels>
    </TabGroup>
  );
}

function TierPicker({ tiers, type, selected, onChange }) {
  const perks = selected.perks ?? [];
  const customAmount =
    selected.name === "Custom Amount" ? selected.amount : "";

  return (
    <>
      <RadioGroup
        aria-label="Donation amount"
        value={selected}
        onChange={onChange}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3"
      >
        {tiers.map((tier) => (
          <Radio
            key={tier.id ?? tier.plan_id}
            value={tier}
            className="relative flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-white/10 bg-white/5 px-2 py-4 text-center text-gray-100 hover:bg-white/10 sm:px-4 sm:py-5 data-checked:border-iff-orange data-checked:bg-iff-orange/10 data-checked:text-white data-focus:outline-none data-focus:ring-2 data-focus:ring-iff-orange"
          >
            {({ checked }) => (
              <>
                <Label
                  as="span"
                  className="text-xl font-semibold tabular-nums sm:text-2xl"
                >
                  ₹{formatINR(tier.amount)}
                </Label>
                {tier.name && (
                  <Description
                    as="span"
                    className="text-xs text-body-grey"
                  >
                    {tier.name}
                  </Description>
                )}
                {checked && (
                  <span
                    aria-hidden="true"
                    className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-iff-orange text-white"
                  >
                    <CheckIcon className="h-3 w-3" />
                  </span>
                )}
              </>
            )}
          </Radio>
        ))}
      </RadioGroup>
      {type === "One Time Donation" && (
        <Field className="mt-6 flex items-center gap-4">
          <Label className="shrink-0 text-sm font-medium text-gray-300">
            Custom amount
          </Label>
          <div className="relative flex-1">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-body-grey"
            >
              ₹
            </span>
            <Input
              type="number"
              min="100"
              step="50"
              placeholder="Enter custom amount"
              value={customAmount}
              onChange={(e) =>
                onChange({
                  name: "Custom Amount",
                  amount: e.target.value,
                  frequency: "onetime",
                  perks: [],
                })
              }
              className={`${inputClass} pl-8 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
            />
          </div>
        </Field>
      )}
      {perks.length > 0 && (
        <div className="mt-8">
          <p className="font-semibold text-white">
            {selected.name} membership perks
          </p>
          <PerkList perks={perks} />
        </div>
      )}
    </>
  );
}

const FIELDS = [
  { name: "name", label: "Name", type: "text", autoComplete: "name", placeholder: "Enter Your Full Name" },
  { name: "pan", label: "PAN", type: "text", maxLength: 10, placeholder: "ABCDE1234F" },
  { name: "email", label: "Email", type: "email", autoComplete: "email", placeholder: "test@example.com" },
  { name: "phone", label: "Phone Number", type: "tel", inputMode: "numeric", maxLength: 10, autoComplete: "tel", placeholder: "9876543210" },
  { name: "address", label: "Address", type: "text", autoComplete: "street-address" },
  { name: "pincode", label: "Pincode", type: "text", inputMode: "numeric", maxLength: 6, autoComplete: "postal-code" },
];

const PersonalInfo = ({
  setCurrentStep,
  currentMembership,
  userDetails,
  setUserDetails,
}) => {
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
    if (!name.trim()) nextErrors.name = "Please enter your full name.";
    if (!/^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/.test(pan)) {
      nextErrors.pan = "Please enter a valid 10-character PAN.";
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      nextErrors.email = "Please enter a valid email address.";
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      nextErrors.phone = "Please enter a 10-digit phone number.";
    }
    if (!address.trim()) nextErrors.address = "Please enter your address.";
    if (!/^[0-9]{6}$/.test(pincode)) {
      nextErrors.pincode = "Please enter a 6-digit pincode.";
    }
    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      e.target.querySelector(`[name="${firstError}"]`)?.focus();
      return;
    }
    setCurrentStep(3);
  };

  return (
    <form
      className="flex flex-col gap-8 lg:flex-row lg:items-center"
      onSubmit={handleSubmit}
      noValidate
    >
      <Fieldset className="lg:w-3/4">
        <Legend as="h2" className="text-xl font-semibold text-white">Personal Info</Legend>
        <div className="mt-6 grid gap-x-6 gap-y-6 sm:grid-cols-2">
          {FIELDS.map(({ name, label, ...props }) => (
            <Field key={name}>
              <Label className="block text-sm font-medium text-white">
                {label}
              </Label>
              <Input
                {...props}
                name={name}
                onChange={handleChange}
                value={userDetails[name]}
                required
                invalid={!!errors[name]}
                className={`${inputClass} mt-2`}
              />
              {errors[name] && <FieldError message={errors[name]} />}
            </Field>
          ))}
        </div>
      </Fieldset>
      <Summary membership={currentMembership}>
        <button className="btn w-full py-3" type="submit">
          Next
        </button>
        <BackButton onClick={() => setCurrentStep(1)} />
      </Summary>
    </form>
  );
};

const Confirmation = ({
  setCurrentStep,
  currentMembership,
  userDetails,
  handlePayment,
  isProcessing,
}) => {
  const perks = currentMembership.perks ?? [];

  return (
    <div className="flex flex-col gap-8 lg:flex-row">
      <div className="lg:w-3/4">
        <h2 className="text-xl font-semibold text-white">Confirmation</h2>
        <p className="mt-1 text-sm text-body-grey">
          {currentMembership.type}
          {currentMembership.frequency !== "onetime" &&
            ` · ${currentMembership.name}`}
        </p>
        {perks.length > 0 && (
          <div className="mt-8">
            <p className="font-semibold text-white">
              {currentMembership.name} membership perks
            </p>
            <PerkList perks={perks} />
          </div>
        )}
      </div>
      <Summary membership={currentMembership}>
        <p className="text-sm text-gray-300">
          {userDetails.name}, would you like to proceed with making the donation?
        </p>
        <button
          className="btn w-full py-3"
          onClick={handlePayment}
          disabled={isProcessing}
        >
          {isProcessing
            ? "Starting payment..."
            : `Pay ₹${formatINR(currentMembership.amount)}`}
        </button>
        <BackButton onClick={() => setCurrentStep(2)} />
      </Summary>
    </div>
  );
};

function FieldError({ message }) {
  return (
    <Description className="mt-1 text-sm text-red-300" role="alert">
      {message}
    </Description>
  );
}

export default DonateWidget;
