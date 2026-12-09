import { useState } from "react";
import { Code2, CheckCircle2, AlertTriangle, Trash2, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { parseCricbuzzCarouselHtml } from "@/lib/cricket/cricbuzzParser";
import { CricketMatch, HtmlParseReport } from "@/lib/cricket/types";

const SAMPLE_CAROUSEL_HTML = `<div class="carousal-list"><div class="carousal-wrapper">
  <div class="carousal-item"><div class="shadow-sm rounded-md"><a href="/live-cricket-scores/151217/aus-vs-nz-1st-test-new-zealand-tour-of-australia-2026-27" title="Australia vs New Zealand, 1st Test"><div class="flex justify-between items-center"><span>1st Test • New Zealand tour of Australia, 2026-27</span><div class="bg-cbLive">Test</div></div><div class="flex flex-col gap-3 my-2"><div class="flex items-center gap-4 justify-between"><div><img alt="australia" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776202/australia.jpg"><span>AUS</span></div><span>177-3</span></div><div class="flex items-center gap-4 justify-between"><div><img alt="new-zealand" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776333/new-zealand.jpg"><span>NZ</span></div><span></span></div></div><span class="text-cbLive">Day 1: 2nd Session</span></a><div><a href="/cricket-series/11858/new-zealand-tour-of-australia-2026-27/matches" title="Schedule">Schedule</a></div></div></div>
  <div class="carousal-item"><div id="taboola-mid-home-carousel-text" class="trc_related_container trc-content-sponsored">Sponsored Ad Filtered</div><div class="shadow-sm rounded-md"><a href="/live-cricket-scores/169743/rsaw-vs-indw-one-off-test-india-women-tour-of-south-africa-2026" title="South Africa Women vs India Women, One-off Test"><div class="flex justify-between items-center"><span>One-off Test • India Women tour of South Africa, 2026</span><div class="bg-cbLive">Test</div></div><div class="flex flex-col gap-3 my-2"><div class="flex items-center gap-4 justify-between"><div><img alt="south-africa-women" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776293/south-africa-women.jpg"><span>South Africa Women</span></div><span></span></div><div class="flex items-center gap-4 justify-between"><div><img alt="india-women" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776182/india-women.jpg"><span>India Women</span></div><span></span></div></div><span class="text-cbPreview">Today • 1:30 PM</span></a><div><a href="/cricket-series/11784/india-women-tour-of-south-africa-2026/matches" title="Schedule">Schedule</a></div></div></div>
  <div class="carousal-item"><div class="shadow-sm rounded-md"><a href="/live-cricket-scores/179424/pakw-vs-wiw-1st-t20i-pakistan-women-tour-of-west-indies-2026" title="Pakistan Women vs West Indies Women, 1st T20I"><div class="flex justify-between items-center"><span>1st T20I • Pakistan Women tour of West Indies, 2026</span><div class="bg-cbItmBkgDark">T20I</div></div><div class="flex flex-col gap-3 my-2"><div class="flex items-center gap-4 justify-between"><div><img alt="pakistan-women" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776311/pakistan-women.jpg"><span>PAKW</span></div><span>135-7 (20)</span></div><div class="flex items-center gap-4 justify-between"><div><img alt="west-indies-women" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776194/west-indies-women.jpg"><span>WIW</span></div><span>136-4 (17.1)</span></div></div><span class="text-cbComplete">West Indies Women won by 6 wkts</span></a><div><a href="/cricket-series/13603/pakistan-women-tour-of-west-indies-2026/matches" title="Schedule">Schedule</a></div></div></div>
  <div class="carousal-item"><div class="shadow-sm rounded-md"><a href="/live-cricket-scores/148001/ban-vs-rsa-3rd-odi-bangladesh-tour-of-south-africa-2026" title="Bangladesh vs South Africa, 3rd ODI"><div class="flex justify-between items-center"><span>3rd ODI • Bangladesh tour of South Africa, 2026</span><div class="bg-cbFour">ODI</div></div><div class="flex flex-col gap-3 my-2"><div class="flex items-center gap-4 justify-between"><div><img alt="bangladesh" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776210/bangladesh.jpg"><span>BAN</span></div><span>271-9 (50)</span></div><div class="flex items-center gap-4 justify-between"><div><img alt="south-africa" src="https://static.cricbuzz.com/a/img/v1/0x0/i1/c776287/south-africa.jpg"><span>RSA</span></div><span>274-7 (48)</span></div></div><span class="text-cbComplete">South Africa won by 3 wkts</span></a><div><a href="/cricket-match-forecast/148001/ban-vs-rsa-3rd-odi-bangladesh-tour-of-south-africa-2026" title="Forecast">Forecast</a><a href="/cricket-series/11606/bangladesh-tour-of-south-africa-2026/matches" title="Schedule">Schedule</a></div></div></div>
</div></div>`;

interface HtmlCarouselParserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplyMatches: (matches: CricketMatch[]) => void;
  onClearParsed: () => void;
  hasParsedMatches: boolean;
}

export default function HtmlCarouselParserModal({
  open,
  onOpenChange,
  onApplyMatches,
  onClearParsed,
  hasParsedMatches,
}: HtmlCarouselParserModalProps) {
  const [htmlInput, setHtmlInput] = useState("");
  const [report, setReport] = useState<HtmlParseReport | null>(null);

  const handleParse = (sourceHtml?: string) => {
    const target = sourceHtml ?? htmlInput;
    const parsed = parseCricbuzzCarouselHtml(target);
    setReport(parsed);
    if (parsed.matches.length > 0) {
      onApplyMatches(parsed.matches);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88dvh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Code2 className="w-5 h-5 text-primary" />
            <span>Carousel HTML Extractor &amp; Parser</span>
          </DialogTitle>
          <DialogDescription>
            Because Cricbuzz&apos;s <code>robots.txt</code> disallows automated crawling (<code>Disallow: /</code>), our
            live feed uses permitted public APIs &amp; RSS. You can also paste any exported carousel HTML snippet here to
            extract teams, flags, runs, wickets, overs, and schedules into our scorecard UI.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 flex-1 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setHtmlInput(SAMPLE_CAROUSEL_HTML);
                handleParse(SAMPLE_CAROUSEL_HTML);
              }}
              className="gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              Load &amp; Parse Sample HTML
            </Button>

            {hasParsedMatches && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  onClearParsed();
                  setReport(null);
                }}
                className="text-destructive hover:text-destructive gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Imported Matches
              </Button>
            )}
          </div>

          <textarea
            value={htmlInput}
            onChange={(e) => setHtmlInput(e.target.value)}
            rows={7}
            placeholder='<div class="carousal-list">...</div>'
            className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />

          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => handleParse()} disabled={!htmlInput.trim()}>
              Extract &amp; Add to Scoreboard
            </Button>
          </div>

          {report && (
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 font-semibold">
                <span className="inline-flex items-center gap-1 text-primary">
                  <CheckCircle2 className="w-4 h-4" />
                  Extracted {report.matches.length} matches
                </span>
                <span className="text-muted-foreground">
                  Carousel items: {report.totalCarouselItems}
                </span>
                <span className="text-amber-600 dark:text-amber-400">
                  Sponsored ads filtered: {report.ignoredAdsCount}
                </span>
              </div>

              {report.warnings.length > 0 && (
                <div className="space-y-1 text-amber-700 dark:text-amber-400">
                  {report.warnings.map((w, i) => (
                    <p key={i} className="flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
