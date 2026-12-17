import Settings from "@/features/settings";

export default function Preferences() {
  return (
    <Settings
      zones={["UTC", ...Intl.supportedValuesOf("timeZone")]}
      currencies={Intl.supportedValuesOf("currency")}
    />
  );
}
