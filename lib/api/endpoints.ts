/**
 * API Endpoints for Puregold Convention POS App
 * Centralized endpoint definitions for type safety and maintainability
 */

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    ME: '/auth/me',
    VERIFY_TOKEN: '/auth/verify',
    VALIDATE_TRS_PIN: '/auth/trs/pin',
    MANAGER_OVERRIDE: '/auth/manager-override',
    REGISTER_CASHIER: '/supplier/register-cashier',
  },

  STORES: {
    LIST: '/storeList',
  },

  ORDER: {
    NEW_ORDER: '/order/new',
    NEW_LOAD_ORDER: '/order/load/new',
    ADD_ITEM: '/order/add-item',
    UPDATE_ITEM: '/order/item',
    REMOVE_ITEM: '/order/item',
    COMPLETE_ORDER: '/order/complete',
    CANCEL_ORDER: '/order/cancel',
    SUPPLIER_ORDER_LIST: '/order/list',
    IT_ORDER_ITEM_LIST: (vendor_code:string) => `order/list/${vendor_code}`,
    ORDER_ITEM_LIST: (order_no:string) => `order/items-list/${order_no}`,
    RETURNED_ITEM_LIST: (returned_id:string) => `order/returned-items/${returned_id}`,
    ORDER_PAYMENT_LIST: (order_no:string) => `order/payments-list/${order_no}`,
    VALIDATE_RETURN_ORDER: (order_no:string) => `order/return/validate/${order_no}`,
    RETURN_REPLACE_FETCH_ORIGINAL_ORDER_ITEMS: (order_no:string) => `order/return/fetch-items/${order_no}`,
    PROCESS_RETURN: 'order/return/process',
    POST_RETURN: 'order/return/post',
    SYNC_EXCHANGE_CART: 'order/return/sync-cart',
    SYNC_CART: 'order/sync-cart',
    SAVE_LOYALTY_CARD: 'order/loyalty_card/save'

  },

  PRODUCTS: {
    SCAN: '/product/scan',
    SCAN_RETURN: '/product/return/scan',
    PRODUCT_LIST: '/product/fetch-list',
  },

  PAYMENTS:{
    PWALLET_PARSE_QR: 'payment/pwallet/qrparse',
    PWALLET_DEBIT: 'payment/pwallet/debit',
    SAVE_CASH: 'payment/cash/save',
    SAVE_CREDIT_CARD: 'payment/credit/save',
    PROCESS_PAYMENT: 'payment/process',
    EPOS_QR_PAYMENT: 'payment/epos/qrph/save',
    SAVE_SKYRO: 'payment/skyro/save'
  },

  SUPPLIER:{
    DASHBOARD_SALES: 'supplier/app/dashboard_sales',
    TOP_SELLING_PRODUCTS: (vendor_code:string) => `supplier/app/supplier-top-selling-products/${vendor_code}`,
    DASHBOARD_PAYMENT_BREAKDOWN: (vendor_code:string) => `supplier/app/supplier-payment-breakdown/${vendor_code}`,
    CASHIER_ANALYTICS: (selectedDate:string) => `supplier/app/cashier-analytics/${selectedDate}`,
    FETCH_CASHIERS: `supplier/app/fetch-cashiers`,
    FETCH_CONVENTION_DATES: `supplier/app/fetch-convention-dates`,
    FETCH_REMITTANCES: (convention_date:string) => `supplier/app/vendor-remittances/${convention_date}`
  },

  LOAD:{
    FETCH_TELOCOS: 'load/fetch-telcos',
    FETCH_DATA_PROMOS: (telco:string) => `load/fetch-telco-promos/${telco}`,
    PROCESS_LOAD_SELLING: `load/process-load-selling`,
    FETCH_LOAD_DETAILS: (order_no:string) => `load/app/fetch-load-items/${order_no}`,
  },

  IT:{
    FETCH_ACTIVE_VENDORS: 'supplier/cms/fetch-active-suppliers',
    FETCH_VENDOR_USERS: (vendor_code:string) => `supplier/fetch-supplier-users/${vendor_code}`,
    RESET_USER_LOGIN: 'supplier/reset-user-login',
    CHANGE_USER_PASSWORD: 'auth/change-user-password',
  }


} as const;

export type Endpoints = typeof API_ENDPOINTS;