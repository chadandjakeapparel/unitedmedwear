import type { Metadata } from "next";
import { GroupOrderLoader } from "@/components/order/group-order-loader";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Group Orders | United Medwear",
  description:
    "Order embroidered lab coats for a whole department or class: choose a logo, upload or paste your roster, and send it in one step.",
};

export default function OrderPage() {
  return (
    <>
      <SiteHeader />
      <main id="main-content">
        <section className="order-hero">
          <div className="container">
            <p className="eyebrow mono">Group orders</p>
            <h1 className="order-title">
              The whole roster,
              <br />
              <em>in one order.</em>
            </h1>
            <p className="lede">
              Choose your logo, then upload your spreadsheet, paste it from
              Excel, or type names in. We check every row for a size and style
              before it reaches us.
            </p>
          </div>
        </section>
        <div className="container order-container">
          <GroupOrderLoader />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
