/* Hai thủ tục về căn hộ, tóm tắt từ phụ lục Quyết định 5548/QĐ-UBND ngày 26/8/2026 (UBND TP.HCM), thủ tục số 13 và 21.
   Khi quy định thay đổi chỉ cần sửa tệp này. Mỗi giấy tờ: [tên, ghi chú, true nếu chỉ cần trong trường hợp riêng]. */
(function (root) {
"use strict";
const LIST = {
  "cap-giay": {
    when: "Áp dụng khi người mua nhận căn hộ từ chủ đầu tư và chưa có Giấy chứng nhận cho căn đó.",
    steps: [["Nộp hồ sơ", "Chủ đầu tư hoặc người mua nộp tại Trung tâm Phục vụ hành chính công các cấp, qua bưu chính hoặc Cổng Dịch vụ công Quốc gia."],
      ["Tiếp nhận", "Nơi tiếp nhận kiểm tra đủ giấy tờ, cấp giấy hẹn và chuyển hồ sơ đi. Thiếu giấy tờ thì trả lại kèm phiếu yêu cầu bổ sung."],
      ["Kiểm tra", "Văn phòng Đăng ký đất đai Thành phố kiểm tra tính hợp lệ trong 03 ngày làm việc."],
      ["Nghĩa vụ tài chính", "Thông tin được chuyển sang cơ quan thuế để xác định và thông báo cho người mua."],
      ["Cấp Giấy chứng nhận", "Cấp cho người mua, đồng thời xác nhận thay đổi trên Giấy chứng nhận đã cấp cho chủ đầu tư."],
      ["Cập nhật và trao giấy", "Chỉnh lý hồ sơ địa chính, cơ sở dữ liệu đất đai rồi trao Giấy chứng nhận."]],
    docs: [["Đơn đăng ký biến động", "Mẫu số 18, do người nhận chuyển nhượng kê khai"], ["Hợp đồng với chủ đầu tư", "Hợp đồng chuyển nhượng quyền sở hữu nhà ở theo quy định"], ["Biên bản bàn giao nhà"], ["Văn bản nghiệm thu đưa công trình vào sử dụng"], ["Giấy chứng nhận đã cấp cho chủ đầu tư"],
      ["Chứng từ hoàn thành nghĩa vụ tài chính", "Chỉ khi dự án điều chỉnh quy hoạch chi tiết làm phát sinh nghĩa vụ tài chính", true], ["Văn bản về việc đại diện", "Chỉ khi nộp qua người đại diện", true]]
  },
  "chuyen-nhuong": {
    when: "Áp dụng khi căn hộ đã có Giấy chứng nhận và được chuyển sang chủ mới.",
    steps: [["Lập hợp đồng và nộp hồ sơ", "Nộp tại Trung tâm Phục vụ hành chính công các cấp, Chi nhánh Văn phòng Đăng ký đất đai, qua bưu chính hoặc Cổng Dịch vụ công Quốc gia."],
      ["Tiếp nhận", "Kiểm tra đủ giấy tờ và cấp giấy hẹn. Thiếu giấy tờ thì trả lại kèm phiếu yêu cầu bổ sung."],
      ["Kiểm tra điều kiện", "Xem Giấy chứng nhận, tranh chấp, kê biên, thời hạn sử dụng đất và các hạn chế khác. Không đủ điều kiện thì trả hồ sơ và nêu lý do."],
      ["Nghĩa vụ tài chính", "Cơ quan thuế xác định và thông báo khoản phải nộp."],
      ["Cập nhật và trao giấy", "Ghi nhận chủ mới vào hồ sơ địa chính, cơ sở dữ liệu đất đai và trao Giấy chứng nhận."]],
    docs: [["Đơn đăng ký biến động", "Mẫu số 18"], ["Giấy chứng nhận đã cấp cho căn hộ"], ["Hợp đồng chuyển nhượng"],
      ["Văn bản đồng ý của bên nhận thế chấp", "Chỉ khi căn hộ đang thế chấp và đã đăng ký", true], ["Văn bản thỏa thuận cấp chung một Giấy chứng nhận", "Chỉ khi có nhiều người cùng nhận chuyển nhượng", true], ["Văn bản về việc đại diện", "Chỉ khi nộp qua người đại diện", true]]
  }
};
// Cấp lần đầu: đến 20 hồ sơ là 8 ngày làm việc, mỗi 30 hồ sơ tiếp theo cộng 5 ngày. Chuyển nhượng: 8 ngày.
function days(k, n) { return k === "cap-giay" && n > 20 ? 8 + 5 * Math.ceil((n - 20) / 30) : 8; }
function addWork(iso, n) { const d = new Date(iso + "T00:00:00Z"); while (n > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6) n--; } return d; }
root.GSThuTuc = { LIST, days, addWork };
if (typeof module !== "undefined" && module.exports) module.exports = root.GSThuTuc;
})(typeof window !== "undefined" ? window : globalThis);
