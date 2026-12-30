const LINE_PUSH_URL = 'https://api.line.me/v2/bot/message/push';
const sendOrderStatusNotification = async (order) => {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;

  console.log('LINE DEBUG:', {
    hasToken: Boolean(token),
    userId: order?.line_user_id,
    status: order?.status,
  });

  if (!token || !order?.line_user_id) return;

const STATUS_MESSAGES = {
  cooking: 'กำลังปรุงอาหารให้คุณอยู่ครับ',
  ready: 'อาหารทำเสร็จแล้ว พร้อมเสิร์ฟที่โต๊ะครับ',
  served: 'เสิร์ฟอาหารเรียบร้อยแล้ว ขอให้อร่อยนะครับ',
  cancelled: 'ออเดอร์นี้ถูกยกเลิก หากมีข้อสงสัยติดต่อพนักงานได้เลยครับ',
};

const sendOrderStatusNotification = async (order) => {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;

  // ถ้าไม่มี Token หรือเป็นออเดอร์ Walk-in (Guest) ให้ข้ามไปเลยไม่ให้ Error
  if (!token || !order?.line_user_id) return;

  const statusText = STATUS_MESSAGES[order.status];
  if (!statusText) return;

  const itemSummary = (order.items || [])
    .map((item) => `- ${item.menu_name} x${item.quantity}`)
    .join('\n');

  const text = [
    `อัปเดตออเดอร์ #${order.order_number} (โต๊ะ ${order.table_number})`,
    `สถานะ: ${statusText}`,
    itemSummary ? `\nรายการ:\n${itemSummary}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const res = await fetch(LINE_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        to: order.line_user_id,
        messages: [{ type: 'text', text }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('ส่งแจ้งเตือน LINE ไม่สำเร็จ:', res.status, errText);
    }
  } catch (error) {
    console.error('LINE Push Error:', error.message);
  }
};

module.exports = { sendOrderStatusNotification };