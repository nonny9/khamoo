// ตารางอัตราส่วนแปลงหน่วย (เทียบกับหน่วยฐานของแต่ละหมวด)
const UNIT_RATES = {
  // หมวดน้ำหนัก (ฐาน: กรัม)
  g: { group: 'weight', rate: 1 },
  'กรัม': { group: 'weight', rate: 1 },
  kg: { group: 'weight', rate: 1000 },
  'กิโลกรัม': { group: 'weight', rate: 1000 },
  'ขีด': { group: 'weight', rate: 100 },

  // หมวดปริมาตร (ฐาน: มิลลิลิตร)
  ml: { group: 'volume', rate: 1 },
  'มิลลิลิตร': { group: 'volume', rate: 1 },
  l: { group: 'volume', rate: 1000 },
  'ลิตร': { group: 'volume', rate: 1000 },
  'ช้อนโต๊ะ': { group: 'volume', rate: 15 },
  'ช้อนชา': { group: 'volume', rate: 5 },

  // หมวดนับชิ้น (ฐาน: ชิ้น)
  'ชิ้น': { group: 'count', rate: 1 },
  'ฟอง': { group: 'count', rate: 1 },
  'ลูก': { group: 'count', rate: 1 },
  'ต้น': { group: 'count', rate: 1 },
  'หัว': { group: 'count', rate: 1 },
  'จาน': { group: 'count', rate: 1 },
};

// แปลงปริมาณจากหน่วยในสูตร (fromUnit) -> หน่วยในคลัง (toUnit)
function convertUnit(amount, fromUnit, toUnit) {
  if (!fromUnit || !toUnit || fromUnit.trim() === toUnit.trim()) {
    return amount;
  }

  const from = UNIT_RATES[fromUnit.trim().toLowerCase()] || UNIT_RATES[fromUnit.trim()];
  const to = UNIT_RATES[toUnit.trim().toLowerCase()] || UNIT_RATES[toUnit.trim()];

  // ถ้าอยู่หมวดเดียวกัน (เช่น กรัม <-> กิโลกรัม หรือ มล. <-> ลิตร) ให้แปลงอัตราส่วน
  if (from && to && from.group === to.group) {
    return (amount * from.rate) / to.rate;
  }

  // ถ้าเป็นหน่วยเฉพาะที่ไม่ได้อยู่ในตาราง ให้คืนค่าตามจำนวนที่กรอก
  return amount;
}

// ดึงรายการหน่วยที่เลือกใช้ได้ให้สอดคล้องกับหน่วยหลักในคลัง
function getCompatibleUnits(stockUnit) {
  const unit = (stockUnit || '').trim();
  const info = UNIT_RATES[unit.toLowerCase()] || UNIT_RATES[unit];

  if (info?.group === 'weight') return ['กรัม', 'ขีด', 'กิโลกรัม'];
  if (info?.group === 'volume') return ['มิลลิลิตร', 'ช้อนชา', 'ช้อนโต๊ะ', 'ลิตร'];
  return [unit || 'ชิ้น'];
}

module.exports = { convertUnit, getCompatibleUnits };