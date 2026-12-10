import { TAP_TO_PAY_APPLE_LIST_URL, TAP_TO_PAY_IN_TRADESMAN, TAP_TO_PAY_OTHER_US } from "../lib/tapToPayProcessors"
import { theme } from "../styles/theme"

export default function TapToPayProcessorGuide() {
  return (
    <details
      style={{
        border: `1px solid ${theme.border}`,
        borderRadius: 12,
        background: "#fff",
        padding: "12px 14px",
      }}
    >
      <summary style={{ cursor: "pointer", fontWeight: 800, color: theme.text }}>
        Tap to Pay processors — read this before you submit a processor
      </summary>
      <div style={{ display: "grid", gap: 12, marginTop: 12, fontSize: 14, lineHeight: 1.5, color: theme.text }}>
        <p style={{ margin: 0 }}>
          Tap to Pay lets a customer tap a contactless card or phone on the shop’s iPhone. The shop picks the processor.
          Tradesman does not pick it and does not turn the tap on when keys are saved. Saving keys only records the
          account for payment links.
        </p>
        <div>
          <div style={{ fontWeight: 800, marginBottom: 6 }}>Can be saved in Provider settings</div>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
            {TAP_TO_PAY_IN_TRADESMAN.map((row) => (
              <li key={row.name}>
                <strong>{row.name}.</strong> {row.how}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div style={{ fontWeight: 800, marginBottom: 6 }}>Other United States options shops ask about</div>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
            {TAP_TO_PAY_OTHER_US.map((row) => (
              <li key={row.name}>
                <strong>{row.name}.</strong> {row.how}
              </li>
            ))}
          </ul>
        </div>
        <p style={{ margin: 0 }}>
          Apple’s full United States list is at{" "}
          <a href={TAP_TO_PAY_APPLE_LIST_URL} target="_blank" rel="noreferrer">
            developer.apple.com/tap-to-pay/regions
          </a>
          . Ask the processor for the current tap rate before you sign. iPhone XS or later is required.
        </p>
      </div>
    </details>
  )
}
