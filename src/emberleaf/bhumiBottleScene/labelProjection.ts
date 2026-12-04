export interface LabelCalibration {
  imageWidth: number;
  imageHeight: number;
  centerX: number;
  halfWidth: number;
  topEdgeY: number;
  topCenterY: number;
  bottomEdgeY: number;
  bottomCenterY: number;
  maxFrontAngleRad: number; // Visible half-angle sampled from front photo
}

/**
 * Calibrated from the Bhumi label artboard (1183 x 3801).
 * Compensates for cylindrical sin(theta) foreshortening and
 * slight top-down camera perspective bow on the label edges.
 */
export const BHUMI_LABEL_CALIBRATION: LabelCalibration = {
  imageWidth: 1183,
  imageHeight: 3801,
  centerX: 584,
  halfWidth: 541,
  topEdgeY: 2148,
  topCenterY: 2178,
  bottomEdgeY: 3052,
  bottomCenterY: 3134,
  maxFrontAngleRad: (78 * Math.PI) / 180,
};

/**
 * Maps cylindrical label coordinates:
 *  - theta: azimuth angle from front center in radians (-maxFrontAngleRad .. +maxFrontAngleRad)
 *  - v: vertical coordinate 0 (top of label) -> 1 (bottom of label)
 * to source image pixel coordinates (x, y) in the uploaded bottle photo.
 */
export function mapLabelAngleToPhotoPixel(
  theta: number,
  v: number,
  cal: LabelCalibration = BHUMI_LABEL_CALIBRATION,
): { x: number; y: number } {
  const clampedTheta = Math.max(
    -cal.maxFrontAngleRad,
    Math.min(cal.maxFrontAngleRad, theta),
  );
  const clampedV = Math.max(0, Math.min(1, v));

  // Cylindrical projection x = cx + R * sin(theta)
  const x = cal.centerX + cal.halfWidth * Math.sin(clampedTheta);

  // Camera slightly above label creates a cosine downward bow toward the front center (theta = 0)
  const cosTheta = Math.cos(clampedTheta);
  const yTop = cal.topEdgeY + (cal.topCenterY - cal.topEdgeY) * cosTheta;
  const yBot = cal.bottomEdgeY + (cal.bottomCenterY - cal.bottomEdgeY) * cosTheta;

  const y = yTop + clampedV * (yBot - yTop);
  return { x, y };
}
