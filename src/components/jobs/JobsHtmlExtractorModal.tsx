import { useState } from "react";
import { AlertTriangle, CheckCircle2, Code2, Sparkles, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { parseSarkariHomepageHtml } from "@/lib/jobs/jobsParser";
import { JobItem, JobMarqueeAlert, JobQuickHighlight } from "@/lib/jobs/types";

const SAMPLE_SARKARI_HTML = `<div class="job-grid">
  <div class="job-box"><a href="https://www.sarkariresult.com/2027/up-police-sub-inspector-dec26/">UP Police Sub Inspector SI Apply Online</a></div>
  <div class="job-box"><a href="https://www.sarkariresult.com/2026/bpsc-aedo-16-2026/">BPSC AEDO 2026 Apply Online</a></div>
</div>
<div id="marquee1"><marquee><a href="https://www.sarkariresult.com/2026/ctet-september-2026/">CTET 2026 Exam City Details</a></marquee></div>
<p class="gb-headline-text"><a href="https://www.sarkariresult.com/result/">Result</a></p>
<ul class="sarkari-quick-list"><li><a href="https://www.sarkariresult.com/upsc/upsc-ies-iss-2026/">UPSC IES ISS Final Result 2026</a></li></ul>
<p class="gb-headline-text"><a href="https://www.sarkariresult.com/admitcard/">Admit Card</a></p>
<ul class="sarkari-quick-list"><li><a href="https://www.sarkariresult.com/2026/ctet-september-2026/">CTET 2026 Admit Card</a></li></ul>
<p class="gb-headline-text"><a href="https://www.sarkariresult.com/latestjob/">Latest Job</a></p>
<ul class="sarkari-quick-list"><li><a href="https://www.sarkariresult.com/2026/rbi-officers-grade-a-dec26/">RBI Officers Grade A Online Form 2026</a></li></ul>`;

interface JobsHtmlExtractorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplyParsed: (payload: {
    highlights: JobQuickHighlight[];
    marqueeAlerts: JobMarqueeAlert[];
    items: JobItem[];
  }) => void;
  onClearParsed: () => void;
  hasParsedHtml: boolean;
}

export default function JobsHtmlExtractorModal({
  open,
  onOpenChange,
  onApplyParsed,
  onClearParsed,
  hasParsedHtml,
}: JobsHtmlExtractorModalProps) {
  const [htmlInput, setHtmlInput] = useState("");
  const [summary, setSummary] = useState<{
    items: number;
    highlights: number;
    marquee: number;
    error?: string;
  } | null>(null);

  const handleParse = (source?: string) => {
    const target = (source ?? htmlInput).trim();
    if (!target) {
      setSummary({ items: 0, highlights: 0, marquee: 0, error: "Please paste valid HTML first." });
      return;
    }

    const parsed = parseSarkariHomepageHtml(target, "html-extractor");
    if (parsed.items.length === 0 && parsed.highlights.length === 0) {
      setSummary({
        items: 0,
        highlights: 0,
        marquee: 0,
        error: "Could not find SarkariResult category boxes (.sarkari-quick-list) or quick highlight links (.job-grid) in this HTML.",
      });
      return;
    }

    setSummary({
      items: parsed.items.length,
      highlights: parsed.highlights.length,
      marquee: parsed.marqueeAlerts.length,
    });
    onApplyParsed(parsed);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88dvh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Code2 className="w-5 h-5 text-primary" />
            <span>Nohar Vikash Manch — Jobs HTML Extractor</span>
          </DialogTitle>
          <DialogDescription>
            Paste fresh recruitment HTML here to extract Result, Admit Card, Latest Job, Answer Key, Syllabus,
            Admission, Certificate, Outsourcing, Important lists and quick-links directly into Nohar Vikash Manch.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 flex-1 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setHtmlInput(SAMPLE_SARKARI_HTML);
                handleParse(SAMPLE_SARKARI_HTML);
              }}
              className="gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              Load &amp; Parse Sample HTML
            </Button>

            {hasParsedHtml && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  onClearParsed();
                  setSummary(null);
                }}
                className="text-destructive hover:text-destructive gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Imported Snapshot
              </Button>
            )}
          </div>

          <textarea
            value={htmlInput}
            onChange={(e) => setHtmlInput(e.target.value)}
            rows={7}
            placeholder="Paste jobs/result portal HTML source here..."
            className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />

          {summary && (
            <div
              className={`rounded-xl border p-3 text-xs space-y-1 ${
                summary.error
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {summary.error ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {summary.error
                    ? summary.error
                    : `Extracted ${summary.items} category posts, ${summary.highlights} top highlights, and ${summary.marquee} breaking alerts!`}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-border">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button type="button" onClick={() => handleParse()} className="gap-1.5">
            Extract &amp; Update Portal
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
