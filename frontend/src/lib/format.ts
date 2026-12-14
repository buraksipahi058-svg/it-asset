import dayjs from 'dayjs';
import 'dayjs/locale/tr';

dayjs.locale('tr');

export const fmtDate = (d?: string | Date | null) => (d ? dayjs(d).format('DD.MM.YYYY') : '-');
export const fmtDateTime = (d?: string | Date | null) => (d ? dayjs(d).format('DD.MM.YYYY HH:mm') : '-');
export const toIsoDate = (d?: Date | string | null) => (d ? dayjs(d).format('YYYY-MM-DD') : '');
