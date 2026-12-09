const fs = require('fs');
const path = require('path');

const cols = 11;
const rows = 11;
const e0 = 500000;
const n0 = 1200000;
const step = 15;

const f = (v) => v.toFixed(3);
// LandXML: Northing first, Easting second.
const ne = (e, n) => `${f(n)} ${f(e)}`;

const pts = [];
for (let j = 0; j < rows; j++) {
  for (let i = 0; i < cols; i++) {
    const e = e0 + i * step;
    const n = n0 + j * step;
    const hill = 8 * Math.exp(-(((e - 500075) ** 2 + (n - 1200075) ** 2) / (2 * 60 * 60)));
    const z =
      100 +
      0.02 * (e - e0) +
      0.015 * (n - n0) +
      3 * Math.sin(i * 0.7) * Math.cos(j * 0.6) +
      hill;
    pts.push({ id: j * cols + i + 1, e, n, z });
  }
}

const faces = [];
for (let j = 0; j < rows - 1; j++) {
  for (let i = 0; i < cols - 1; i++) {
    const a = j * cols + i + 1;
    const b = a + 1;
    const c = a + cols;
    const d = c + 1;
    faces.push([a, b, d]);
    faces.push([a, d, c]);
  }
}

const pnts = pts.map((p) => `        <P id="${p.id}">${ne(p.e, p.n)} ${f(p.z)}</P>`).join('\n');
const faceLines = faces.map((t) => `        <F>${t.join(' ')}</F>`).join('\n');

const alignments = `
    <Alignment name="Main Line A" length="178.540" staStart="0.000" desc="Demo alignment">
      <CoordGeom>
        <Line dir="90.00000000" length="60.000">
          <Start>${ne(499980, 1200040)}</Start>
          <End>${ne(500040, 1200040)}</End>
        </Line>
        <Curve rot="ccw" chord="56.569" crvType="arc" delta="90.00000000" dirStart="90.00000000" dirEnd="0.00000000" length="62.832" radius="40.000">
          <Start>${ne(500040, 1200040)}</Start>
          <Center>${ne(500040, 1200080)}</Center>
          <End>${ne(500080, 1200080)}</End>
        </Curve>
        <Line dir="0.00000000" length="60.000">
          <Start>${ne(500080, 1200080)}</Start>
          <End>${ne(500080, 1200140)}</End>
        </Line>
      </CoordGeom>
    </Alignment>
    <Alignment name="Branch B" length="70.000" staStart="0.000">
      <CoordGeom>
        <Line dir="45.00000000" length="70.000">
          <Start>${ne(500010, 1200000)}</Start>
          <End>${ne(500059.497, 1200049.497)}</End>
        </Line>
      </CoordGeom>
    </Alignment>`;

const parcels = `
    <Parcel name="Parcel 101" area="1200.000" code="LND">
      <CoordGeom>
        <Line><Start>${ne(500020, 1200010)}</Start><End>${ne(500060, 1200010)}</End></Line>
        <Line><Start>${ne(500060, 1200010)}</Start><End>${ne(500060, 1200040)}</End></Line>
        <Line><Start>${ne(500060, 1200040)}</Start><End>${ne(500020, 1200040)}</End></Line>
        <Line><Start>${ne(500020, 1200040)}</Start><End>${ne(500020, 1200010)}</End></Line>
      </CoordGeom>
    </Parcel>
    <Parcel name="Parcel 102" area="900.000" code="LND">
      <CoordGeom>
        <Line><Start>${ne(500090, 1200020)}</Start><End>${ne(500120, 1200020)}</End></Line>
        <Line><Start>${ne(500120, 1200020)}</Start><End>${ne(500120, 1200050)}</End></Line>
        <Line><Start>${ne(500120, 1200050)}</Start><End>${ne(500090, 1200050)}</End></Line>
        <Line><Start>${ne(500090, 1200050)}</Start><End>${ne(500090, 1200020)}</End></Line>
      </CoordGeom>
    </Parcel>`;

const planFeatures = `
    <PlanFeature name="Drainage ditch" code="DITCH">
      <CoordGeom>
        <Line><Start>${ne(500000, 1200100)}</Start><End>${ne(500070, 1200100)}</End></Line>
        <Line><Start>${ne(500070, 1200100)}</Start><End>${ne(500070, 1200130)}</End></Line>
      </CoordGeom>
    </PlanFeature>
    <PlanFeature name="Road edge" code="EDGE">
      <CoordGeom>
        <Line><Start>${ne(499980, 1200035)}</Start><End>${ne(500040, 1200035)}</End></Line>
        <Line><Start>${ne(500040, 1200035)}</Start><End>${ne(500085, 1200080)}</End></Line>
      </CoordGeom>
    </PlanFeature>`;

const cgPoints = [
  { id: '1', name: 'BM-01', code: 'BM', e: 500000, n: 1200000, z: 100.2 },
  { id: '2', name: 'BM-02', code: 'BM', e: 500150, n: 1200000, z: 103.1 },
  { id: '3', name: 'BM-03', code: 'BM', e: 500150, n: 1200150, z: 105.4 },
  { id: '4', name: 'BM-04', code: 'BM', e: 500000, n: 1200150, z: 102.6 },
  { id: '5', name: 'P-01', code: 'GCP', e: 500075, n: 1200075, z: 108.9 },
  { id: '6', name: 'P-02', code: 'GCP', e: 500040, n: 1200040, z: 101.4 },
]
  .map((p) => `    <CgPoint id="${p.id}" name="${p.name}" code="${p.code}">${ne(p.e, p.n)} ${f(p.z)}</CgPoint>`)
  .join('\n');

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2" version="1.2" date="2026-12-09" time="08:30:00" language="English">
  <Units>
    <Metric linearUnit="meter" areaUnit="squareMeter" volumeUnit="cubicMeter" angularUnit="decimal degrees" directionUnit="decimal degrees"/>
  </Units>
  <CoordinateSystem name="VN-2000 / TM-3 105 do 00"/>
  <Project name="LandXML Preview sample project" desc="Illustrative data"/>
  <Application name="LandXML Preview" manufacturer="chieund" version="0.0.2"/>
  <Alignments name="Alignments">
${alignments}
  </Alignments>
  <Surfaces>
    <Surface name="Natural terrain">
      <Definition surfType="TIN">
        <Pnts>
${pnts}
        </Pnts>
        <Faces>
${faceLines}
        </Faces>
      </Definition>
    </Surface>
  </Surfaces>
  <Parcels>
${parcels}
  </Parcels>
  <PlanFeatures>
${planFeatures}
  </PlanFeatures>
  <CgPoints>
${cgPoints}
  </CgPoints>
</LandXML>
`;

const outDir = path.resolve(__dirname, '..', 'samples');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'demo-road.landxml');
fs.writeFileSync(outFile, xml, 'utf8');
console.log('wrote', outFile, xml.length, 'bytes', pts.length, 'points', faces.length, 'faces');
