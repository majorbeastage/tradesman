import { useState } from "react"
import type { ProductPackageId } from "../../lib/productPackages"
import { PRICING_TIERS } from "../../lib/pricingPageContent"
import { EMPTY_SIGNUP_OFFER, storeSignupOffer, type SignupOfferSelection } from "../../lib/signupOfferCatalog"
import PricingLayoutCards from "./pricing/PricingLayoutCards"
import SignupOfferMenu from "./pricing/SignupOfferMenu"
import {
  PricingAddonsSection,
  PricingFeesSection,
  PricingFooter,
  PricingHeader,
  PricingHero,
  PricingPageShell,
  sectionStyle,
  usePricingExpanded,
  usePricingResponsive,
} from "./pricing/PricingShared"

type Props = {
  onBack: () => void
  onSignup: () => void
  onSignupWithPackage: (packageId: ProductPackageId) => void
  onHelpDecidingProduct?: () => void
}

export default function PricingPage({ onBack, onSignup, onSignupWithPackage, onHelpDecidingProduct }: Props) {
  const isMobile = usePricingResponsive()
  const [expandedId, setExpandedId] = usePricingExpanded("office_manager_pro")
  const [offer, setOffer] = useState<SignupOfferSelection>(EMPTY_SIGNUP_OFFER)

  return (
    <PricingPageShell>
      <PricingHeader onBack={onBack} onSignup={onSignup} onHelpDecidingProduct={onHelpDecidingProduct} isMobile={isMobile} />
      <PricingHero onSignup={onSignup} />
      <section style={sectionStyle}>
        <SignupOfferMenu
          value={offer}
          onChange={setOffer}
          continueLabel="Sign up with this selection"
          onContinue={() => {
            storeSignupOffer(offer)
            onSignup()
          }}
        />
      </section>
      <section style={{ ...sectionStyle, paddingTop: 0 }}>
        <h2 style={{ margin: "0 0 8px", fontSize: 24 }}>Packages already for sale</h2>
      </section>
      <PricingLayoutCards
        tiers={PRICING_TIERS}
        expandedId={expandedId}
        setExpandedId={setExpandedId}
        onSignupWithPackage={onSignupWithPackage}
        isMobile={isMobile}
      />
      <PricingAddonsSection />
      <PricingFeesSection />
      <PricingFooter />
    </PricingPageShell>
  )
}
