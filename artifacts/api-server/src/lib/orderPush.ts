import type { TestOrderData } from '@workspace/db';
import { portions } from './test-marketplace';

const pickupTime = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
});

export function newOrderPush(orderId: number, order: TestOrderData) {
  const first = order.customerName.trim().split(/\s+/)[0];
  const time = pickupTime.format(new Date(order.scheduledAt)).toUpperCase();
  return { orderId, title: `New order #${orderId}`,
    body: `${first} · ${portions(order.items)} items · ₹${order.total} · pickup ${time} IST` };
}

export function statusPush(orderId: number, status: string, reason: string, customerCancelled: boolean) {
  const titles: Record<string, string> = {
    accepted: 'Your order is getting prepared.',
    ready: 'Your order is ready for pickup.',
    declined: 'Order rejected by the kitchen',
    completed: 'Order collected. Enjoy!',
    cancelled: customerCancelled ? `Customer cancelled order #${orderId}` : 'Order cancelled by the kitchen',
  };
  const title = titles[status];
  if (!title) return null;
  return { orderId, title, body: ['declined', 'cancelled'].includes(status) ? reason.trim() : `Order #${orderId}` };
}
