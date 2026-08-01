const supabaseClient = window.supabaseClient;

const welcomeText =
    document.getElementById("welcome-text");

const logoutButton =
    document.getElementById("logout-button");

const orderForm =
    document.getElementById("order-form");

const bienSoInput =
    document.getElementById("bien-so");

const loaiXeSelect =
    document.getElementById("loai-xe");

const ghiChuInput =
    document.getElementById("ghi-chu");

const soDienThoaiInput =
    document.getElementById("so-dien-thoai");

const tenKhachHangInput =
    document.getElementById("ten-khach-hang");

const customerHistory =
    document.getElementById("customer-history");

const workStatusToggle =
    document.getElementById("work-status-toggle");

const workStatusText =
    document.getElementById("work-status-text");

const workTimeText =
    document.getElementById("work-time-text");

const workerTools =
    document.getElementById("worker-tools");

const workLockedMessage =
    document.getElementById("work-locked-message");

const closeShopButton =
    document.getElementById("close-shop-button");

const serviceSelection =
    document.getElementById("service-selection");

const productSelection =
    document.getElementById("product-selection");

const orderTotal =
    document.getElementById("order-total");

const orderMessage =
    document.getElementById("order-message");

const confirmOrderButton =
    document.getElementById("confirm-order-button");

const oilWarning =
    document.getElementById("oil-warning");

const state = {
    hoSo: null,
    loaiXe: [],
    dichVu: [],
    sanPham: [],
    realtimeChannel: null,
    caLamViec: null
};

let realtimeRefreshTimer = null;


/* =====================================================
   CÁC HÀM TIỆN ÍCH
===================================================== */

function dinhDangTien(soTien) {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0
    }).format(Number(soTien) || 0);
}

function dinhDangSoLuong(soLuong) {
    return new Intl.NumberFormat("vi-VN", {
        maximumFractionDigits: 2
    }).format(Number(soLuong) || 0);
}

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function hienThiThongBao(noiDung, loai = "") {
    orderMessage.textContent = noiDung;
    orderMessage.className =
        `message order-message ${loai}`.trim();
}

function layKhoangThoiGianHomNay() {
    const hienTai = new Date();

    const batDau = new Date(
        hienTai.getFullYear(),
        hienTai.getMonth(),
        hienTai.getDate(),
        0,
        0,
        0,
        0
    );

    const ketThuc = new Date(
        hienTai.getFullYear(),
        hienTai.getMonth(),
        hienTai.getDate() + 1,
        0,
        0,
        0,
        0
    );

    return {
        batDau: batDau.toISOString(),
        ketThuc: ketThuc.toISOString()
    };
}


/* =====================================================
   KIỂM TRA ĐĂNG NHẬP
===================================================== */

async function kiemTraDangNhap() {
    const {
        data: sessionData,
        error: sessionError
    } = await supabaseClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.replace("index.html");
        return null;
    }

    const user = sessionData.session.user;

    const {
        data: hoSo,
        error: hoSoError
    } = await supabaseClient
        .from("ho_so_nguoi_dung")
        .select("id, ho_ten, vai_tro, dang_hoat_dong")
        .eq("id", user.id)
        .single();

    if (
        hoSoError ||
        !hoSo ||
        !["chu", "tho"].includes(hoSo.vai_tro) ||
        !hoSo.dang_hoat_dong
    ) {
        console.error(
            "Không thể xác minh tài khoản:",
            hoSoError
        );

        alert("Tài khoản không có quyền sử dụng ứng dụng.");

        await supabaseClient.auth.signOut();

        window.location.replace("index.html");
        return null;
    }

    state.hoSo = hoSo;
    welcomeText.textContent = `Xin chào, ${hoSo.ho_ten}`;

    return hoSo;
}


/* =====================================================
   TẢI DANH MỤC
===================================================== */

async function taiDanhMuc() {
    const [
        loaiXeResult,
        dichVuResult,
        sanPhamResult
    ] = await Promise.all([
        supabaseClient
            .from("loai_xe")
            .select(`
                id,
                ma_loai_xe,
                ten_loai_xe,
                thu_tu
            `)
            .eq("dang_hoat_dong", true)
            .order("thu_tu", {
                ascending: true
            }),

        supabaseClient
            .from("dich_vu")
            .select(`
                id,
                ma_dich_vu,
                ten_dich_vu,
                nhom_dich_vu,
                gia_mac_dinh,
                mien_phi_khi_thay_nhot,
                ap_dung_loai_xe,
                thu_tu
            `)
            .eq("dang_hoat_dong", true)
            .order("thu_tu", {
                ascending: true
            }),

        supabaseClient
            .from("san_pham")
            .select(`
                id,
                ten_san_pham,
                don_vi_tinh,
                gia_ban,
                so_luong_ton,
                loai_san_pham_id,
                loai_san_pham (
                    ten_loai_san_pham,
                    nhom_san_pham
                )
            `)
            .eq("dang_hoat_dong", true)
            .order("ten_san_pham", {
                ascending: true
            })
    ]);

    if (loaiXeResult.error) {
        throw loaiXeResult.error;
    }

    if (dichVuResult.error) {
        throw dichVuResult.error;
    }

    if (sanPhamResult.error) {
        throw sanPhamResult.error;
    }

    state.loaiXe = loaiXeResult.data ?? [];
    state.dichVu = dichVuResult.data ?? [];

    state.sanPham = (sanPhamResult.data ?? []).map(
        function (sanPham) {
            return {
                ...sanPham,

                ten_loai_san_pham:
                    sanPham.loai_san_pham
                        ?.ten_loai_san_pham ?? "",

                nhom_san_pham:
                    sanPham.loai_san_pham
                        ?.nhom_san_pham ?? ""
            };
        }
    );

    hienThiLoaiXe();
    hienThiDichVu();
    hienThiSanPham();
}


/* =====================================================
   HIỂN THỊ LOẠI XE
===================================================== */

function hienThiLoaiXe() {
    const options = state.loaiXe
        .map(function (loaiXe) {
            return `
                <option value="${loaiXe.id}">
                    ${escapeHtml(loaiXe.ten_loai_xe)}
                </option>
            `;
        })
        .join("");

    loaiXeSelect.innerHTML = options;

    const xeMay = state.loaiXe.find(function (item) {
        return item.ma_loai_xe === "XE_MAY";
    });

    if (xeMay) {
        loaiXeSelect.value = String(xeMay.id);
    }
}


/* =====================================================
   HIỂN THỊ DỊCH VỤ
===================================================== */

function hienThiDichVu() {
    const loaiXe = state.loaiXe.find(function (item) {
        return item.id === Number(loaiXeSelect.value);
    });

    const nhomLoaiXe = loaiXe?.ma_loai_xe === "XE_HOI"
        ? "xe_hoi"
        : "xe_may";

    const dichVuPhuHop = state.dichVu.filter(function (dichVu) {
        return !dichVu.ap_dung_loai_xe ||
            dichVu.ap_dung_loai_xe === "tat_ca" ||
            dichVu.ap_dung_loai_xe === nhomLoaiXe;
    });

    if (dichVuPhuHop.length === 0) {
        serviceSelection.innerHTML = `
            <div class="empty-state">
                Chưa có dịch vụ nào.
            </div>
        `;

        return;
    }

    serviceSelection.innerHTML = dichVuPhuHop
        .map(function (dichVu) {
            const ghiChu =
                dichVu.mien_phi_khi_thay_nhot
                    ? "Miễn phí khi thay nhớt"
                    : "Giá dịch vụ";

            return `
                <label
                    class="choice-card"
                    data-service-card="${dichVu.id}"
                >
                    <input
                        class="service-checkbox visually-hidden"
                        type="checkbox"
                        value="${dichVu.id}"
                        data-service-code="${escapeHtml(
                            dichVu.ma_dich_vu
                        )}"
                    >

                    <span class="choice-checkmark">✓</span>

                    <span class="choice-content">
                        <strong>
                            ${escapeHtml(dichVu.ten_dich_vu)}
                        </strong>

                        <small>
                            ${escapeHtml(ghiChu)}
                        </small>
                    </span>

                    <span
                        class="choice-price"
                        data-service-price="${dichVu.id}"
                    >
                        ${dinhDangTien(
                            dichVu.gia_mac_dinh
                        )}
                    </span>
                </label>
            `;
        })
        .join("");

    document
        .querySelectorAll(".service-checkbox")
        .forEach(function (checkbox) {
            checkbox.addEventListener(
                "change",
                xuLyThayDoiDichVu
            );
        });
}

function xuLyThayDoiDichVu(event) {
    const checkbox = event.currentTarget;

    if (
        checkbox.dataset.serviceCode === "THAY_NHOT" &&
        checkbox.checked
    ) {
        const ruaXeCheckbox = document.querySelector(
            '.service-checkbox[data-service-code="RUA_XE"]'
        );

        if (ruaXeCheckbox) {
            ruaXeCheckbox.checked = true;
        }
    }

    capNhatLuaChonVaTongTien();
}


/* =====================================================
   HIỂN THỊ SẢN PHẨM
===================================================== */

function hienThiSanPham() {
    if (state.sanPham.length === 0) {
        productSelection.innerHTML = `
            <div class="empty-state">
                <strong>Chưa có sản phẩm trong kho</strong>

                <p>
                    Có thể tạo đơn rửa xe ngay.
                    Dữ liệu nhớt sẽ được thêm sau.
                </p>
            </div>
        `;

        capNhatLuaChonVaTongTien();
        return;
    }

    productSelection.innerHTML = state.sanPham
        .map(function (sanPham) {
            const hetHang =
                Number(sanPham.so_luong_ton) <= 0;

            return `
                <article
                    class="product-choice"
                    data-product-card="${sanPham.id}"
                >
                    <label class="product-check">
                        <input
                            class="product-checkbox"
                            type="checkbox"
                            value="${sanPham.id}"
                            data-product-group="${escapeHtml(
                                sanPham.nhom_san_pham
                            )}"
                            ${hetHang ? "disabled" : ""}
                        >

                        <span>
                            <strong>
                                ${escapeHtml(
                                    sanPham.ten_san_pham
                                )}
                            </strong>

                            <small>
                                ${escapeHtml(
                                    sanPham.ten_loai_san_pham
                                )}
                            </small>
                        </span>
                    </label>

                    <div class="product-information">
                        <strong>
                            ${dinhDangTien(sanPham.gia_ban)}
                        </strong>

                        <span>
                            Còn
                            ${dinhDangSoLuong(
                                sanPham.so_luong_ton
                            )}
                            ${escapeHtml(
                                sanPham.don_vi_tinh
                            )}
                        </span>
                    </div>

                    <div class="quantity-box">
                        <label
                            for="product-quantity-${sanPham.id}"
                        >
                            Số lượng
                        </label>

                        <input
                            id="product-quantity-${sanPham.id}"
                            class="product-quantity"
                            type="number"
                            min="0.01"
                            max="${sanPham.so_luong_ton}"
                            step="0.01"
                            value="1"
                            data-product-id="${sanPham.id}"
                            disabled
                        >
                    </div>

                    ${
                        hetHang
                            ? `
                                <span class="out-of-stock">
                                    Hết hàng
                                </span>
                            `
                            : ""
                    }
                </article>
            `;
        })
        .join("");

    document
        .querySelectorAll(".product-checkbox")
        .forEach(function (checkbox) {
            checkbox.addEventListener(
                "change",
                function () {
                    const productId =
                        checkbox.value;

                    const quantityInput =
                        document.querySelector(
                            `.product-quantity[data-product-id="${productId}"]`
                        );

                    if (quantityInput) {
                        quantityInput.disabled =
                            !checkbox.checked;
                    }

                    capNhatLuaChonVaTongTien();
                }
            );
        });

    document
        .querySelectorAll(".product-quantity")
        .forEach(function (input) {
            input.addEventListener(
                "input",
                capNhatLuaChonVaTongTien
            );
        });

    capNhatLuaChonVaTongTien();
}


/* =====================================================
   TÍNH TỔNG TIỀN
===================================================== */

function layDichVuDaChon() {
    return Array.from(
        document.querySelectorAll(
            ".service-checkbox:checked"
        )
    ).map(function (checkbox) {
        const id = Number(checkbox.value);

        return state.dichVu.find(
            function (dichVu) {
                return dichVu.id === id;
            }
        );
    }).filter(Boolean);
}

function laySanPhamDaChon() {
    return Array.from(
        document.querySelectorAll(
            ".product-checkbox:checked"
        )
    ).map(function (checkbox) {
        const id = Number(checkbox.value);

        const sanPham = state.sanPham.find(
            function (item) {
                return item.id === id;
            }
        );

        const quantityInput =
            document.querySelector(
                `.product-quantity[data-product-id="${id}"]`
            );

        const soLuong =
            Number(quantityInput?.value || 1);

        return {
            sanPham,
            soLuong
        };
    }).filter(function (item) {
        return item.sanPham;
    });
}

function capNhatLuaChonVaTongTien() {
    const dichVuDaChon = layDichVuDaChon();
    const sanPhamDaChon = laySanPhamDaChon();

    const coThayNhot = dichVuDaChon.some(
        function (dichVu) {
            return dichVu.nhom_dich_vu === "thay_nhot";
        }
    );

    let tongTien = 0;

    state.dichVu.forEach(function (dichVu) {
        const card = document.querySelector(
            `[data-service-card="${dichVu.id}"]`
        );

        const checkbox = card?.querySelector(
            ".service-checkbox"
        );

        const priceElement = document.querySelector(
            `[data-service-price="${dichVu.id}"]`
        );

        const duocMienPhi =
            coThayNhot &&
            dichVu.mien_phi_khi_thay_nhot;

        const giaHienTai = duocMienPhi
            ? 0
            : Number(dichVu.gia_mac_dinh);

        if (card) {
            card.classList.toggle(
                "selected",
                Boolean(checkbox?.checked)
            );
        }

        if (priceElement) {
            priceElement.textContent = duocMienPhi
                ? "Miễn phí"
                : dinhDangTien(giaHienTai);

            priceElement.classList.toggle(
                "free-price",
                duocMienPhi
            );
        }

        if (checkbox?.checked) {
            tongTien += giaHienTai;
        }
    });

    sanPhamDaChon.forEach(function (item) {
        const soLuongHopLe =
            Number.isFinite(item.soLuong) &&
            item.soLuong > 0
                ? item.soLuong
                : 0;

        tongTien +=
            Number(item.sanPham.gia_ban) *
            soLuongHopLe;

        const card = document.querySelector(
            `[data-product-card="${item.sanPham.id}"]`
        );

        card?.classList.add("selected");
    });

    document
        .querySelectorAll(".product-choice")
        .forEach(function (card) {
            const checkbox =
                card.querySelector(".product-checkbox");

            card.classList.toggle(
                "selected",
                Boolean(checkbox?.checked)
            );
        });

    const coNhotDuocChon = sanPhamDaChon.some(
        function (item) {
            return item.sanPham.nhom_san_pham === "nhot";
        }
    );

    oilWarning.hidden =
        !coThayNhot || coNhotDuocChon;

    orderTotal.textContent =
        dinhDangTien(tongTien);
}


/* =====================================================
   TẠO ĐƠN HÀNG
===================================================== */

async function taoDonHang(event) {
    event.preventDefault();

    hienThiThongBao("");

    if (!state.caLamViec) {
        hienThiThongBao(
            "Hãy bật trạng thái làm việc trước khi tạo đơn.",
            "error"
        );
        return;
    }

    const dichVuDaChon = layDichVuDaChon();
    const sanPhamDaChon = laySanPhamDaChon();

    if (
        dichVuDaChon.length === 0 &&
        sanPhamDaChon.length === 0
    ) {
        hienThiThongBao(
            "Vui lòng chọn ít nhất một dịch vụ hoặc sản phẩm.",
            "error"
        );

        return;
    }

    const coThayNhot = dichVuDaChon.some(
        function (dichVu) {
            return dichVu.nhom_dich_vu === "thay_nhot";
        }
    );

    const coNhotDuocChon = sanPhamDaChon.some(
        function (item) {
            return item.sanPham.nhom_san_pham === "nhot";
        }
    );

    if (coThayNhot && !coNhotDuocChon) {
        hienThiThongBao(
            "Đã chọn thay nhớt nhưng chưa chọn loại nhớt.",
            "error"
        );

        return;
    }

    for (const item of sanPhamDaChon) {
        if (
            !Number.isFinite(item.soLuong) ||
            item.soLuong <= 0
        ) {
            hienThiThongBao(
                `Số lượng "${item.sanPham.ten_san_pham}" không hợp lệ.`,
                "error"
            );

            return;
        }

        if (
            item.soLuong >
            Number(item.sanPham.so_luong_ton)
        ) {
            hienThiThongBao(
                `Sản phẩm "${item.sanPham.ten_san_pham}" không đủ tồn kho.`,
                "error"
            );

            return;
        }
    }

    const pDichVu = dichVuDaChon.map(
        function (dichVu) {
            return {
                dich_vu_id: dichVu.id,
                so_luong: 1
            };
        }
    );

    const pSanPham = sanPhamDaChon.map(
        function (item) {
            return {
                san_pham_id: item.sanPham.id,
                so_luong: item.soLuong
            };
        }
    );

    const loaiXeValue = loaiXeSelect.value;

    confirmOrderButton.disabled = true;
    confirmOrderButton.textContent = "ĐANG LƯU ĐƠN...";

    try {
        const {
            data: donHangId,
            error
        } = await supabaseClient.rpc(
            "tao_don_hang",
            {
                p_bien_so:
                    bienSoInput.value.trim() || null,

                p_loai_xe_id:
                    loaiXeValue
                        ? Number(loaiXeValue)
                        : null,

                p_dich_vu: pDichVu,
                p_san_pham: pSanPham,

                p_ghi_chu:
                    ghiChuInput.value.trim() || null
            }
        );

        if (error) {
            throw error;
        }

        const { error: customerError } = await supabaseClient.rpc(
            "gan_khach_hang_vao_don",
            {
                p_don_hang_id: Number(donHangId),
                p_ho_ten: tenKhachHangInput.value.trim() || null,
                p_so_dien_thoai: soDienThoaiInput.value.trim() || null,
                p_bien_so: bienSoInput.value.trim() || null
            }
        );

        if (customerError) {
            console.warn("Đơn đã lưu nhưng chưa gắn được khách hàng:", customerError);
        }

        hienThiThongBao(
            `Đã tạo đơn hàng #${donHangId} thành công.`,
            "success"
        );

        datLaiForm();

        await taiLaiSanPham();
    } catch (error) {
        console.error("Lỗi tạo đơn hàng:", error);

        hienThiThongBao(
            error.message ||
                "Không thể tạo đơn hàng.",
            "error"
        );
    } finally {
        confirmOrderButton.disabled = false;

        confirmOrderButton.textContent =
            "XÁC NHẬN HOÀN THÀNH";
    }
}

function datLaiForm() {
    orderForm.reset();

    const xeMay = state.loaiXe.find(function (item) {
        return item.ma_loai_xe === "XE_MAY";
    });

    if (xeMay) {
        loaiXeSelect.value = String(xeMay.id);
    }

    customerHistory.hidden = true;
    customerHistory.innerHTML = "";
    hienThiDichVu();

    document
        .querySelectorAll(".product-quantity")
        .forEach(function (input) {
            input.value = "1";
            input.disabled = true;
        });

    capNhatLuaChonVaTongTien();
}


/* =====================================================
   CHAM CONG, KHACH HANG VA DONG CUA
===================================================== */

function capNhatGiaoDienCa(caLamViec) {
    const dangLam = Boolean(caLamViec);
    state.caLamViec = caLamViec;
    workStatusToggle.checked = dangLam;
    workerTools.hidden = !dangLam;
    workerTools.classList.toggle("is-locked", !dangLam);
    workLockedMessage.hidden = dangLam;
    closeShopButton.disabled = !dangLam;

    if (dangLam) {
        const batDau = new Date(caLamViec.bat_dau);
        workStatusText.textContent = "Đang làm việc";
        workTimeText.textContent = `Bắt đầu lúc ${batDau.toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit"
        })} ngày ${batDau.toLocaleDateString("vi-VN")}`;
    } else {
        workStatusText.textContent = "Chưa bắt đầu ca";
        workTimeText.textContent = "Quẹt công tắc để chấm công và mở các công cụ.";
    }
}

async function taiTrangThaiCa() {
    const { data, error } = await supabaseClient.rpc("lay_trang_thai_ca");
    if (error) {
        throw error;
    }
    capNhatGiaoDienCa(Array.isArray(data) ? data[0] ?? null : data);
}

async function thayDoiTrangThaiCa() {
    workStatusToggle.disabled = true;
    try {
        if (workStatusToggle.checked) {
            const { error } = await supabaseClient.rpc("bat_dau_ca");
            if (error) throw error;
        } else {
            const dongY = window.confirm("Kết thúc ca làm việc hiện tại?");
            if (!dongY) {
                workStatusToggle.checked = true;
                return;
            }
            const { error } = await supabaseClient.rpc("ket_thuc_ca");
            if (error) throw error;
        }
        await taiTrangThaiCa();
    } catch (error) {
        console.error("Không đổi được trạng thái ca:", error);
        alert(error.message || "Không đổi được trạng thái làm việc.");
        await taiTrangThaiCa().catch(function () {});
    } finally {
        workStatusToggle.disabled = false;
    }
}

async function timLichSuKhachHang() {
    const tuKhoa = soDienThoaiInput.value.trim() || bienSoInput.value.trim();
    if (tuKhoa.length < 3) {
        customerHistory.hidden = true;
        return;
    }

    const { data, error } = await supabaseClient.rpc(
        "tim_lich_su_khach_hang",
        { p_tu_khoa: tuKhoa }
    );

    if (error || !data) {
        customerHistory.hidden = true;
        return;
    }

    const khachHang = data.khach_hang ?? {};
    if (!tenKhachHangInput.value && khachHang.ho_ten) {
        tenKhachHangInput.value = khachHang.ho_ten;
    }
    if (!soDienThoaiInput.value && khachHang.so_dien_thoai) {
        soDienThoaiInput.value = khachHang.so_dien_thoai;
    }

    customerHistory.hidden = false;
    const donGanDay = (data.don_gan_day ?? []).map(function (don) {
        return `<li>${new Date(don.created_at).toLocaleDateString("vi-VN")} · ${dinhDangTien(don.tong_tien)}</li>`;
    }).join("");

    customerHistory.innerHTML = `
        <strong>${escapeHtml(khachHang.ho_ten || "Khách quen")}</strong>
        <span>${Number(data.tong_so_don || 0)} lần sử dụng dịch vụ</span>
        <span>Tổng mua: ${dinhDangTien(data.tong_tien)}</span>
        <small>Dùng lịch sử này làm căn cứ tặng nhớt.</small>
        ${donGanDay ? `<ul>${donGanDay}</ul>` : ""}
    `;
}

async function dongCuaVaChotTien() {
    const dongY = window.confirm(
        "Đóng cửa sẽ kết thúc tất cả ca đang làm và chốt số tiền hôm nay. Tiếp tục?"
    );
    if (!dongY) return;

    closeShopButton.disabled = true;
    closeShopButton.textContent = "ĐANG CHỐT TIỀN...";
    try {
        const { data, error } = await supabaseClient.rpc("dong_cua_va_chot_tien");
        if (error) throw error;
        capNhatGiaoDienCa(null);
        alert(
            `Đã đóng cửa. ${data.so_don || 0} đơn, tiền chốt: ${dinhDangTien(data.tien_chot)}.`
        );
    } catch (error) {
        console.error("Không chốt được ngày:", error);
        alert(error.message || "Không thể đóng cửa và chốt tiền.");
    } finally {
        closeShopButton.textContent = "ĐÓNG CỬA VÀ CHỐT TIỀN";
        closeShopButton.disabled = !state.caLamViec;
    }
}

async function taiLaiSanPham() {
    const {
        data,
        error
    } = await supabaseClient
        .from("san_pham")
        .select(`
            id,
            ten_san_pham,
            don_vi_tinh,
            gia_ban,
            so_luong_ton,
            loai_san_pham_id,
            loai_san_pham (
                ten_loai_san_pham,
                nhom_san_pham
            )
        `)
        .eq("dang_hoat_dong", true)
        .order("ten_san_pham", {
            ascending: true
        });

    if (error) {
        console.error(
            "Không tải lại được sản phẩm:",
            error
        );

        return;
    }

    state.sanPham = (data ?? []).map(
        function (sanPham) {
            return {
                ...sanPham,

                ten_loai_san_pham:
                    sanPham.loai_san_pham
                        ?.ten_loai_san_pham ?? "",

                nhom_san_pham:
                    sanPham.loai_san_pham
                        ?.nhom_san_pham ?? ""
            };
        }
    );

    hienThiSanPham();
}


/* =====================================================
   ĐƠN HÀNG HÔM NAY
===================================================== */

async function taiDonHangHomNay() {
    const {
        batDau,
        ketThuc
    } = layKhoangThoiGianHomNay();

    refreshOrdersButton.disabled = true;

    try {
        const {
            data,
            error
        } = await supabaseClient
            .from("don_hang")
            .select(`
                id,
                bien_so,
                loai_xe_id,
                tong_tien,
                trang_thai,
                created_at,
                chi_tiet_dich_vu (
                    ten_dich_vu,
                    mien_phi
                ),
                chi_tiet_san_pham (
                    ten_san_pham,
                    so_luong,
                    don_vi_tinh
                )
            `)
            .gte("created_at", batDau)
            .lt("created_at", ketThuc)
            .order("created_at", {
                ascending: false
            })
            .limit(50);

        if (error) {
            throw error;
        }

        hienThiDonHang(data ?? []);
    } catch (error) {
        console.error(
            "Không tải được đơn hàng:",
            error
        );

        recentOrders.innerHTML = `
            <p class="message error">
                Không tải được danh sách đơn hàng.
            </p>
        `;
    } finally {
        refreshOrdersButton.disabled = false;
    }
}

function hienThiDonHang(danhSachDonHang) {
    const donHoanThanh = danhSachDonHang.filter(
        function (donHang) {
            return donHang.trang_thai === "hoan_thanh";
        }
    );

    const doanhThu = donHoanThanh.reduce(
        function (tong, donHang) {
            return tong + Number(donHang.tong_tien);
        },
        0
    );

    todayRevenue.textContent =
        dinhDangTien(doanhThu);

    todayOrderCount.textContent =
        String(donHoanThanh.length);

    if (danhSachDonHang.length === 0) {
        recentOrders.innerHTML = `
            <div class="empty-state">
                <strong>Hôm nay chưa có đơn hàng</strong>

                <p>
                    Đơn đầu tiên sẽ xuất hiện tại đây.
                </p>
            </div>
        `;

        return;
    }

    recentOrders.innerHTML = danhSachDonHang
        .map(function (donHang) {
            const loaiXe = state.loaiXe.find(
                function (item) {
                    return item.id === donHang.loai_xe_id;
                }
            );

            const dichVu = (
                donHang.chi_tiet_dich_vu ?? []
            ).map(function (item) {
                return item.mien_phi
                    ? `${item.ten_dich_vu} (miễn phí)`
                    : item.ten_dich_vu;
            });

            const sanPham = (
                donHang.chi_tiet_san_pham ?? []
            ).map(function (item) {
                return (
                    `${item.ten_san_pham} × ` +
                    `${dinhDangSoLuong(item.so_luong)} ` +
                    `${item.don_vi_tinh}`
                );
            });

            const noiDung = [
                ...dichVu,
                ...sanPham
            ];

            const thoiGian = new Date(
                donHang.created_at
            ).toLocaleTimeString("vi-VN", {
                hour: "2-digit",
                minute: "2-digit"
            });

            const daHuy =
                donHang.trang_thai === "da_huy";

            return `
                <article
                    class="order-item ${daHuy ? "canceled" : ""}"
                >
                    <div class="order-item-top">
                        <div>
                            <strong class="order-license">
                                ${
                                    donHang.bien_so
                                        ? escapeHtml(
                                            donHang.bien_so
                                        )
                                        : "Không có biển số"
                                }
                            </strong>

                            <p class="order-meta">
                                ${escapeHtml(
                                    loaiXe?.ten_loai_xe ??
                                    "Chưa chọn loại xe"
                                )}
                                ·
                                ${escapeHtml(thoiGian)}
                            </p>
                        </div>

                        <strong class="order-price">
                            ${dinhDangTien(
                                donHang.tong_tien
                            )}
                        </strong>
                    </div>

                    <div class="order-services">
                        ${
                            noiDung.length > 0
                                ? noiDung
                                    .map(function (item) {
                                        return `
                                            <span>
                                                ${escapeHtml(item)}
                                            </span>
                                        `;
                                    })
                                    .join("")
                                : `
                                    <span>
                                        Chưa có chi tiết
                                    </span>
                                `
                        }
                    </div>

                    ${
                        daHuy
                            ? `
                                <span class="canceled-badge">
                                    Đã hủy
                                </span>
                            `
                            : ""
                    }
                </article>
            `;
        })
        .join("");
}


/* =====================================================
   REALTIME
===================================================== */

function dangKyRealtime() {
    if (state.realtimeChannel) {
        supabaseClient.removeChannel(
            state.realtimeChannel
        );
    }

    state.realtimeChannel = supabaseClient
        .channel("don-hang-dashboard")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "don_hang"
            },
            function () {
                clearTimeout(realtimeRefreshTimer);

                realtimeRefreshTimer = setTimeout(
                    taiDonHangHomNay,
                    250
                );
            }
        )
        .subscribe(function (status) {
            if (status === "SUBSCRIBED") {
                realtimeStatus.className =
                    "realtime-badge connected";

                realtimeStatus.innerHTML = `
                    <span class="realtime-dot"></span>
                    Realtime đang hoạt động
                `;

                return;
            }

            if (
                status === "CHANNEL_ERROR" ||
                status === "TIMED_OUT"
            ) {
                realtimeStatus.className =
                    "realtime-badge error";

                realtimeStatus.innerHTML = `
                    <span class="realtime-dot"></span>
                    Realtime bị gián đoạn
                `;

                return;
            }

            realtimeStatus.className =
                "realtime-badge waiting";

            realtimeStatus.innerHTML = `
                <span class="realtime-dot"></span>
                Đang kết nối Realtime
            `;
        });
}


/* =====================================================
   SỰ KIỆN
===================================================== */

orderForm.addEventListener(
    "submit",
    taoDonHang
);

workStatusToggle.addEventListener("change", thayDoiTrangThaiCa);
closeShopButton.addEventListener("click", dongCuaVaChotTien);
loaiXeSelect.addEventListener("change", hienThiDichVu);
soDienThoaiInput.addEventListener("blur", timLichSuKhachHang);
bienSoInput.addEventListener("blur", timLichSuKhachHang);

logoutButton.addEventListener(
    "click",
    async function () {
        logoutButton.disabled = true;
        logoutButton.textContent = "Đang thoát...";

        if (state.realtimeChannel) {
            await supabaseClient.removeChannel(
                state.realtimeChannel
            );
        }

        await supabaseClient.auth.signOut();

        window.location.replace("index.html");
    }
);

window.addEventListener(
    "beforeunload",
    function () {
        if (state.realtimeChannel) {
            supabaseClient.removeChannel(
                state.realtimeChannel
            );
        }
    }
);


/* =====================================================
   KHỞI ĐỘNG ỨNG DỤNG
===================================================== */

async function khoiDongUngDung() {
    try {
        const hoSo = await kiemTraDangNhap();

        if (!hoSo) {
            return;
        }

        await Promise.all([
            taiDanhMuc(),
            taiTrangThaiCa()
        ]);
    } catch (error) {
        console.error(
            "Không thể khởi động ứng dụng:",
            error
        );

        alert(
            "Không thể tải dữ liệu ứng dụng. " +
            "Hãy kiểm tra kết nối và thử lại."
        );
    }
}

khoiDongUngDung();