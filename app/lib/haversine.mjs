const EARTH_RADIUS_KM = 6371.0088;

function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

export function haversineDistanceKm(latitudeA, longitudeA, latitudeB, longitudeB) {
  const deltaLatitude = toRadians(latitudeB - latitudeA);
  const deltaLongitude = toRadians(longitudeB - longitudeA);
  const firstLatitude = toRadians(latitudeA);
  const secondLatitude = toRadians(latitudeB);

  const haversine = Math.sin(deltaLatitude / 2) ** 2
    + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(deltaLongitude / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(haversine));
}
