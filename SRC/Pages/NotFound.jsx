import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import Logo from "@/components/Logo";

export default function NotFoundPage() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = "Not found — Dare";
  }, []);
  return (
    <div className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="mb-7 flex justify-center">
          <Link to="/" className="press rounded-xl active:scale-95" aria-label="Dare home">
            <Logo />
          </Link>
        </div>
        <div className="glass rounded-[28px] px-6 py-10 text-center">
          <p className="eyebrow">Wrong turn</p>
          <h1 className="headline mt-3 text-[1.7rem]">Nothing here.</h1>
          <p className="mt-2.5 break-words text-[13px] leading-relaxed text-muted-foreground">
            {pathname} isn't one of ours. Today's dare is still waiting.
          </p>
          <Link
            to="/"
            className="press mt-6 inline-flex h-12 items-center justify-center rounded-2xl bg-primary px-6 text-[15px] font-semibold text-primary-foreground active:scale-[0.97]"
          >
            Back to today
          </Link>
        </div>
      </div>
    </div>
  );
}
