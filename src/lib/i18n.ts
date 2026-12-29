export type Locale = "en" | "zh";

export const presetActivityNames: Record<string, Record<Locale, string>> = {
  "俯卧撑": { en: "Push-ups", zh: "俯卧撑" },
  "引体向上": { en: "Pull-ups", zh: "引体向上" },
  "深蹲": { en: "Squats", zh: "深蹲" },
  "爬行": { en: "Crawling", zh: "爬行" },
};

export const weekdays: Record<Locale, string[]> = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  zh: ["日", "一", "二", "三", "四", "五", "六"],
};

export const monthLabels: Record<Locale, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  zh: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
};

export const monthFormat: Record<Locale, string> = {
  en: "MMM YYYY",
  zh: "YYYY 年 M 月",
};

export const translations: Record<Locale, Record<string, string>> = {
  en: {
    "nav.calendar": "Calendar",
    "nav.activities": "Activities",
    "nav.search": "Search",
    "nav.stats": "Stats",

    "cal.date": "Date",
    "cal.mark": "Mark",
    "cal.unmark": "Unmark",

    "act.title": "Activities",
    "act.desc": "Add, edit, or delete activities here. Deleting an activity also removes its calendar entries.",
    "act.editTitle": "Edit Activity",
    "act.addTitle": "Add Activity",
    "act.namePlaceholder": "Activity name",
    "act.colorLabel": "Activity color",
    "act.save": "Save",
    "act.add": "Add",
    "act.reset": "Reset",
    "act.list": "Activity List",
    "act.preset": "Preset",
    "act.edit": "Edit",
    "act.delete": "Delete",

    "search.title": "Search",
    "search.from": "From",
    "search.to": "To",
    "search.all": "All Activities",
    "search.search": "Search",
    "search.noResults": "No entries found in this range.",
    "search.entries": "entries",

    "stats.title": "Stats",
    "stats.exportCsv": "Export CSV",
    "stats.exporting": "Exporting...",
    "stats.exportFailed": "Export failed",
    "stats.less": "Less",
    "stats.more": "More",
    "stats.last30": "Last 30 days count",
    "stats.range": "Date range",
    "stats.pastYear": "Past year",
    "stats.entries": "entries",
    "stats.yearSummary": "entries in the past year, covering",
    "stats.days": "days",
  },
  zh: {
    "nav.calendar": "月历",
    "nav.activities": "活动管理",
    "nav.search": "搜索",
    "nav.stats": "统计",

    "cal.date": "日期",
    "cal.mark": "标记",
    "cal.unmark": "取消",

    "act.title": "活动管理",
    "act.desc": "在这里新增、编辑或删除活动。删除活动会同时删除该活动已有的日历标记。",
    "act.editTitle": "编辑活动",
    "act.addTitle": "新增活动",
    "act.namePlaceholder": "活动名称",
    "act.colorLabel": "活动颜色",
    "act.save": "保存活动",
    "act.add": "添加活动",
    "act.reset": "重置",
    "act.list": "活动列表",
    "act.preset": "预定义",
    "act.edit": "编辑",
    "act.delete": "删除",

    "search.title": "搜索",
    "search.from": "开始日期",
    "search.to": "结束日期",
    "search.all": "所有活动",
    "search.search": "搜索",
    "search.noResults": "该范围内没有标记。",
    "search.entries": "条记录",

    "stats.title": "统计",
    "stats.exportCsv": "导出 CSV",
    "stats.exporting": "导出中...",
    "stats.exportFailed": "导出失败",
    "stats.less": "少",
    "stats.more": "多",
    "stats.last30": "最近 30 天次数",
    "stats.range": "时间范围",
    "stats.pastYear": "过去一年",
    "stats.entries": "条",
    "stats.yearSummary": "条记录，覆盖",
    "stats.days": "天",
  },
};
