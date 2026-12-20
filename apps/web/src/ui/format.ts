const persianNumber = new Intl.NumberFormat("fa-IR");
export const formatNumber = (value: number) => persianNumber.format(value);
export const formatToman = (value: number) => `${formatNumber(value)} تومان`;
