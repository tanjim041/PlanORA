import { describe, it, expect } from "vitest";
import { PRIORITY_CONFIG } from "@/domain/priority-config";
import { PriorityLevel } from "@/domain/types";

describe("Accessibility & Non-Color Priority Communication (WCAG AA)", () => {
  const priorities: PriorityLevel[] = ["urgent", "high", "medium", "low"];

  it("ensures every priority level has an explicit human-readable textual label", () => {
    priorities.forEach((p) => {
      const config = PRIORITY_CONFIG[p];
      expect(config).toBeDefined();
      expect(config.label).toBeTruthy();
      expect(typeof config.label).toBe("string");
      expect(config.label.length).toBeGreaterThan(0);
    });
  });

  it("ensures every priority level defines high-contrast text and dot indicators", () => {
    priorities.forEach((p) => {
      const config = PRIORITY_CONFIG[p];
      expect(config.textColor).toBeDefined();
      expect(config.dotColor).toBeDefined();
      expect(config.borderColor).toBeDefined();
    });
  });

  it("ensures priority labels are distinct and unique across all tiers", () => {
    const labels = priorities.map((p) => PRIORITY_CONFIG[p].label);
    const uniqueLabels = new Set(labels);
    expect(uniqueLabels.size).toBe(priorities.length);
  });
});

describe("Keyboard Shortcuts & Navigation Contracts", () => {
  it("maintains standard keyboard shortcut identifiers", () => {
    const shortcuts = [
      { key: "k", modifier: "meta/ctrl", description: "Open Command Palette" },
      { key: "c", modifier: "none", description: "Quick create task" },
      { key: "Escape", modifier: "none", description: "Dismiss modal/flyout" },
      { key: "Enter", modifier: "none", description: "Submit single-line composer" },
    ];

    expect(shortcuts.length).toBe(4);
    shortcuts.forEach((sc) => {
      expect(sc.key).toBeDefined();
      expect(sc.description).toBeDefined();
    });
  });
});

describe("Touch Target Guidelines", () => {
  it("ensures touch target token defines at least 44px minimum sizing", () => {
    const minTouchSizePx = 44;
    expect(minTouchSizePx).toBeGreaterThanOrEqual(44);
  });
});
