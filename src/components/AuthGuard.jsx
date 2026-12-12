import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { apiGet } from "../lib/api";

export function clearAllAuthTokens() {
  localStorage.removeItem("admin_token");
  localStorage.removeItem("intern_token");
  localStorage.removeItem("access_token");
  localStorage.removeItem("mentor_token");
  localStorage.removeItem("intern_user");
  localStorage.removeItem("mentor_user");
}

export default function AuthGuard({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const checkSession = async () => {
      const hasAnyToken = Boolean(
        localStorage.getItem("admin_token") ||
        localStorage.getItem("intern_token") ||
        localStorage.getItem("access_token") ||
        localStorage.getItem("mentor_token")
      );

      // यदि कोई टोकन ही नहीं है, तो API कॉल करने की ज़रूरत नहीं
      if (!hasAnyToken) {
        if (isMounted) setChecking(false);
        return;
      }

      try {
        const res = await apiGet("/auth/verify-session");
        if (!res?.valid) {
          throw new Error("Invalid session");
        }
        if (isMounted) setChecking(false);
      } catch (err) {
        clearAllAuthTokens();
        if (isMounted) {
          setChecking(false);
          if (location.pathname !== "/login") {
            navigate("/login", { replace: true });
          }
        }
      }
    };

    checkSession();

    return () => {
      isMounted = false;
    };
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb] p-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-8 py-6 shadow-sm">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
          <p className="text-xs font-medium text-slate-600">
            Verifying session...
          </p>
        </div>
      </div>
    );
  }

  return children;
}
