"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { QrCode, CheckCircle2, XCircle, Search, WifiOff, Loader2 } from "lucide-react";

interface CheckInResult {
  success: boolean;
  attendee_name?: string;
  attendee_email?: string;
  ticket_tier?: string;
  checked_in_at?: string;
  error?: string;
}

interface QRScannerProps {
  eventId: string;
}

export function QRScanner({ eventId }: QRScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [manualSearch, setManualSearch] = useState("");
  const [manualLoading, setManualLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [totalCheckedIn, setTotalCheckedIn] = useState(0);
  const scannerRef = useRef<any>(null);
  const resultTimeout = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const showResult = useCallback((res: CheckInResult) => {
    setResult(res);
    if (resultTimeout.current) clearTimeout(resultTimeout.current);
    resultTimeout.current = setTimeout(() => {
      setResult(null);
    }, 5000);
    if (res.success) {
      setTotalCheckedIn((c) => c + 1);
    }
  }, []);

  const checkIn = useCallback(
    async (qrToken: string) => {
      try {
        const response = await fetch(`/api/checkin/${encodeURIComponent(qrToken)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event_id: eventId, qr_token: qrToken }),
        });
        const data = await response.json();
        showResult(data);
      } catch {
        showResult({ success: false, error: "network_error" });
      }
    },
    [eventId, showResult]
  );

  async function startScanner() {
    if (typeof window === "undefined") return;
    const { Html5Qrcode } = await import("html5-qrcode");

    setScanning(true);
    const scanner = new Html5Qrcode("qr-reader");
    scannerRef.current = scanner;

    try {
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        async (decodedText) => {
          // Pause scanning while processing
          await scanner.pause(true);
          await checkIn(decodedText);
          // Resume after 2s
          setTimeout(() => {
            if (scannerRef.current) {
              try { scannerRef.current.resume(); } catch {}
            }
          }, 2000);
        },
        () => {} // ignore not-found frames
      );
    } catch {
      setScanning(false);
    }
  }

  async function stopScanner() {
    if (scannerRef.current) {
      try { await scannerRef.current.stop(); } catch {}
      scannerRef.current = null;
    }
    setScanning(false);
  }

  async function handleManualSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!manualSearch.trim()) return;
    setManualLoading(true);

    // Try searching by name/email via a direct query fallback
    // In production, add a search endpoint; for now use qr_token search
    await checkIn(manualSearch.trim());
    setManualLoading(false);
    setManualSearch("");
  }

  useEffect(() => () => { stopScanner(); }, []);

  return (
    <div className="space-y-4">
      {/* Status bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {!isOnline && (
            <Badge variant="warning" className="flex items-center gap-1">
              <WifiOff className="h-3 w-3" /> Offline
            </Badge>
          )}
        </div>
        <div className="text-sm font-medium">
          Checked in today: <span className="text-primary">{totalCheckedIn}</span>
        </div>
      </div>

      {/* Result feedback */}
      {result && (
        <div
          className={`rounded-xl p-6 text-center transition-all ${
            result.success
              ? "bg-green-500 text-white"
              : "bg-red-500 text-white"
          }`}
        >
          {result.success ? (
            <>
              <CheckCircle2 className="h-12 w-12 mx-auto mb-2" />
              <p className="text-2xl font-bold">{result.attendee_name || "Attendee"}</p>
              <p className="text-green-100 mt-1">{result.ticket_tier}</p>
            </>
          ) : (
            <>
              <XCircle className="h-12 w-12 mx-auto mb-2" />
              <p className="text-xl font-bold">
                {result.error === "already_checked_in"
                  ? "Already Checked In"
                  : result.error === "ticket_not_found"
                  ? "Ticket Not Found"
                  : result.error === "ticket_invalid"
                  ? "Invalid Ticket"
                  : "Check-In Failed"}
              </p>
            </>
          )}
        </div>
      )}

      {/* QR Reader container */}
      <div id="qr-reader" className={scanning ? "block rounded-xl overflow-hidden" : "hidden"} />

      {/* Scanner controls */}
      <div className="flex gap-3">
        {!scanning ? (
          <Button className="flex-1" onClick={startScanner} size="lg">
            <QrCode className="mr-2 h-5 w-5" /> Start QR Scanner
          </Button>
        ) : (
          <Button variant="outline" className="flex-1" onClick={stopScanner} size="lg">
            Stop Scanner
          </Button>
        )}
      </div>

      {/* Manual search */}
      <div className="pt-2 border-t">
        <p className="text-xs text-muted-foreground mb-2">Manual entry (paste QR token)</p>
        <form onSubmit={handleManualSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Paste QR token..."
              value={manualSearch}
              onChange={(e) => setManualSearch(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={manualLoading || !manualSearch}>
            {manualLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check In"}
          </Button>
        </form>
      </div>
    </div>
  );
}
