import {
  DEFAULT_GRADING_STATE,
  sanitizeGradingState,
  type ColorGradingState,
} from '../contracts/grading.types';

function readCrsNumber(xml: string, fieldName: string): number | undefined {
  // Match attribute form: crs:Exposure2012="+0.45"
  const attrRegex = new RegExp(`crs:${fieldName}\\s*=\\s*["']([^"']+)["']`, 'i');
  const attrMatch = xml.match(attrRegex);
  if (attrMatch?.[1] !== undefined) {
    const num = Number(attrMatch[1].trim());
    if (Number.isFinite(num)) return num;
  }

  // Match element tag form: <crs:Exposure2012>+0.45</crs:Exposure2012>
  const tagRegex = new RegExp(`<crs:${fieldName}>\\s*([^<\\s]+)\\s*</crs:${fieldName}>`, 'i');
  const tagMatch = xml.match(tagRegex);
  if (tagMatch?.[1] !== undefined) {
    const num = Number(tagMatch[1].trim());
    if (Number.isFinite(num)) return num;
  }

  return undefined;
}

function readCrsString(xml: string, fieldName: string): string | undefined {
  const attrRegex = new RegExp(`crs:${fieldName}\\s*=\\s*["']([^"']+)["']`, 'i');
  const attrMatch = xml.match(attrRegex);
  if (attrMatch?.[1]) return attrMatch[1].trim();

  const tagRegex = new RegExp(`<crs:${fieldName}[\\s\\S]*?>([\\s\\S]*?)</crs:${fieldName}>`, 'i');
  const tagMatch = xml.match(tagRegex);
  if (tagMatch?.[1]) {
    const clean = tagMatch[1].replace(/<[^>]+>/g, '').trim();
    if (clean) return clean;
  }
  return undefined;
}

export function parseXmp(
  xmlText: string,
  fallbackName = 'Lightroom XMP Preset',
): { name: string; values: ColorGradingState; matchedFields: number } {
  if (!xmlText.includes('crs:') && !xmlText.includes('xmpmeta')) {
    throw new Error('File .xmp tidak memiliki namespace Adobe Camera Raw / Lightroom (crs:).');
  }

  const partial: Partial<ColorGradingState> = {};
  let matchedFields = 0;

  const assign = <K extends keyof ColorGradingState>(key: K, val: number | undefined) => {
    if (val !== undefined && Number.isFinite(val)) {
      partial[key] = val;
      matchedFields++;
    }
  };

  assign('exposure', readCrsNumber(xmlText, 'Exposure2012'));
  assign('contrast', readCrsNumber(xmlText, 'Contrast2012'));
  assign('highlights', readCrsNumber(xmlText, 'Highlights2012'));
  assign('shadows', readCrsNumber(xmlText, 'Shadows2012'));

  const incTemp = readCrsNumber(xmlText, 'IncrementalTemperature');
  if (incTemp !== undefined) {
    assign('temperature', incTemp);
  } else {
    const kelvin = readCrsNumber(xmlText, 'Temperature');
    if (kelvin !== undefined && kelvin > 1500) {
      // Convert absolute Kelvin relative to neutral 5500K daylight into -100..+100 range
      assign('temperature', Math.round(((kelvin - 5500) / 3500) * 100));
    }
  }

  const incTint = readCrsNumber(xmlText, 'IncrementalTint');
  if (incTint !== undefined) {
    assign('tint', incTint);
  } else {
    assign('tint', readCrsNumber(xmlText, 'Tint'));
  }

  assign('vibrance', readCrsNumber(xmlText, 'Vibrance'));
  assign('saturation', readCrsNumber(xmlText, 'Saturation'));

  assign(
    'shadowHue',
    readCrsNumber(xmlText, 'SplitToningShadowHue') ?? readCrsNumber(xmlText, 'ColorGradeShadowHue'),
  );
  assign(
    'shadowSat',
    readCrsNumber(xmlText, 'SplitToningShadowSaturation') ??
      readCrsNumber(xmlText, 'ColorGradeShadowSat'),
  );
  assign(
    'highlightHue',
    readCrsNumber(xmlText, 'SplitToningHighlightHue') ??
      readCrsNumber(xmlText, 'ColorGradeHighlightHue'),
  );
  assign(
    'highlightSat',
    readCrsNumber(xmlText, 'SplitToningHighlightSaturation') ??
      readCrsNumber(xmlText, 'ColorGradeHighlightSat'),
  );

  assign('blueLum', readCrsNumber(xmlText, 'LuminanceAdjustmentBlue'));
  assign('greenHue', readCrsNumber(xmlText, 'HueAdjustmentGreen'));
  assign('greenSat', readCrsNumber(xmlText, 'SaturationAdjustmentGreen'));
  assign('grain', readCrsNumber(xmlText, 'GrainAmount'));

  const vig = readCrsNumber(xmlText, 'PostCropVignetteAmount') ?? readCrsNumber(xmlText, 'VignetteAmount');
  if (vig !== undefined) {
    // Lightroom darkening vignettes are negative (-100..0); map magnitude to 0..100
    assign('vignette', vig < 0 ? Math.abs(vig) : vig);
  }

  // Check ToneCurvePV2012 black point lift (e.g., first rdf:li "0, 22") for matte fade
  const toneCurveMatch = xmlText.match(
    /<crs:ToneCurvePV2012>\s*<rdf:Seq>\s*<rdf:li>\s*0\s*,\s*(\d+)\s*<\/rdf:li>/i,
  );
  if (toneCurveMatch?.[1]) {
    const blackLift = Number(toneCurveMatch[1]);
    if (Number.isFinite(blackLift) && blackLift > 0) {
      assign('fade', Math.min(100, Math.round((blackLift / 64) * 100)));
    }
  }

  if (matchedFields === 0) {
    throw new Error('Tidak ditemukan parameter warna Camera Raw / Lightroom yang didukung pada file .xmp.');
  }

  const presetName =
    readCrsString(xmlText, 'Name') ??
    readCrsString(xmlText, 'PresetName') ??
    fallbackName.replace(/\.xmp$/i, '');

  return {
    name: presetName,
    values: sanitizeGradingState(partial, DEFAULT_GRADING_STATE),
    matchedFields,
  };
}
