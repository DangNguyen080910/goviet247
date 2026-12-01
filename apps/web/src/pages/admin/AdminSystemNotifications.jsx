// Path: goviet247/apps/web/src/pages/admin/AdminSystemNotifications.jsx
import { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Tabs,
  Tab,
  Stack,
  TextField,
  Button,
  Switch,
  FormControlLabel,
  Snackbar,
  Alert,
  CircularProgress,
  Divider,
} from "@mui/material";

import {
  fetchSystemNotifications,
  createSystemNotification,
  updateSystemNotification,
  deleteSystemNotification,
} from "../../api/systemNotifications";

export default function AdminSystemNotifications() {
  const [tab, setTab] = useState("DRIVER");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState([]);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [active, setActive] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [pinRequired, setPinRequired] = useState(false);
  const [pinOrder, setPinOrder] = useState("0");
  const [priorityDraft, setPriorityDraft] = useState({});
  const [expanded, setExpanded] = useState({});

  const [snack, setSnack] = useState({
    open: false,
    text: "",
    type: "success",
  });

  const showSnack = (text, type = "success") => {
    setSnack({ open: true, text, type });
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await fetchSystemNotifications({
        audience: tab,
      });
      setItems(data);
    } catch (err) {
      console.error(err);
      showSnack(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [tab]);

  const handleCreate = async () => {
    if (!title.trim() || !content.trim()) {
      showSnack("Vui lòng nhập đầy đủ tiêu đề và nội dung", "error");
      return;
    }

    if (saving) return;
    setSaving(true);
    try {
      await createSystemNotification({
        title: title.trim(),
        message: content.trim(),
        audience: tab,
        isActive: active,
        isPinnedByDefault: pinned || pinRequired,
        isPinRequired: pinRequired,
        pinOrder: Number(pinOrder || 0),
      });

      showSnack(active ? "Đã gửi thông báo." : "Đã lưu thông báo ở trạng thái tắt, chưa gửi cho người nhận.");

      setTitle("");
      setContent("");
      setActive(true);
      setPinned(false);
      setPinRequired(false);
      setPinOrder("0");

      loadData();
    } catch (err) {
      console.error(err);
      showSnack(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item) => {
    if (saving) return;
    setSaving(true);
    try {
      await updateSystemNotification(item.id, {
        isActive: !item.isActive,
      });

      showSnack("Cập nhật trạng thái thành công");
      loadData();
    } catch (err) {
      console.error(err);
      showSnack(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handlePin = async item => {
    if (saving) return;
    setSaving(true);
    try {
      await updateSystemNotification(item.id, { isPinnedByDefault: !item.isPinnedByDefault });
      showSnack("Đã đổi ghim mặc định; giữ nguyên lựa chọn riêng của người nhận.");
      await loadData();
    } catch (error) { showSnack(error.message, "error"); }
    finally { setSaving(false); }
  };

  const handlePinRequired = async item => {
    if (saving) return;
    setSaving(true);
    try {
      await updateSystemNotification(item.id, { isPinRequired: !item.isPinRequired });
      showSnack(item.isPinRequired ? "Đã cho phép người nhận tự bỏ ghim." : "Đã bật ghim bắt buộc; người nhận không thể bỏ ghim.");
      await loadData();
    } catch (error) { showSnack(error.message, "error"); }
    finally { setSaving(false); }
  };

  const handlePrioritySave = async item => {
    const value = Number(priorityDraft[item.id] ?? item.pinOrder ?? 0);
    if (!Number.isInteger(value) || value < 0 || value > 9999) {
      showSnack("Thứ tự ghim phải là số nguyên từ 0 đến 9999.", "error");
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await updateSystemNotification(item.id, { pinOrder: value });
      showSnack("Đã lưu thứ tự ghim. Số lớn hơn sẽ hiện trước trong nhóm thông báo ghim.");
      setPriorityDraft(current => ({ ...current, [item.id]: String(value) }));
      await loadData();
    } catch (error) { showSnack(error.message, "error"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (item) => {
    if (saving || !window.confirm(`Xoá thông báo “${item.title}”? Thao tác này không thể hoàn tác.`)) return;
    setSaving(true);
    try {
      await deleteSystemNotification(item.id);
      setItems(current => current.filter(row => row.id !== item.id));
      showSnack("Đã xoá thông báo.");
    } catch (err) {
      showSnack(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
        Thông Báo Hệ Thống
      </Typography>

      <Paper sx={{ mb: 2 }}>
        <Tabs
          value={tab}
          onChange={(e, v) => setTab(v)}
          indicatorColor="primary"
          textColor="primary"
        >
          <Tab label="DRIVER" value="DRIVER" />
          <Tab label="RIDER" value="RIDER" />
        </Tabs>
      </Paper>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
          Tạo thông báo mới
        </Typography>

        <Stack spacing={2}>
          <TextField
            label="Tiêu đề"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            fullWidth
          />

          <TextField
            label="Nội dung"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            fullWidth
            multiline
            minRows={3}
          />

          <FormControlLabel
            control={
              <Switch
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
            }
            label="Kích hoạt ngay"
          />

          <FormControlLabel control={<Switch checked={pinned} onChange={e => setPinned(e.target.checked)} />} label="Ghim mặc định cho người nhận" />
          <FormControlLabel control={<Switch checked={pinRequired} onChange={e => { setPinRequired(e.target.checked); if (e.target.checked) setPinned(true); }} />} label="Ghim bắt buộc (không thể bỏ ghim)" />
          <TextField type="number" label="Ưu tiên ghim" helperText="Chỉ áp dụng với thông báo được ghim; số lớn hơn hiển thị trước." value={pinOrder} onChange={e => setPinOrder(e.target.value)} inputProps={{ min: 0, max: 9999, step: 1 }} />
          <Typography variant="caption">Có thể bật ghim mặc định để người nhận tự bỏ ghim, hoặc bật ghim bắt buộc để giữ thông báo luôn được ghim.</Typography>
          <Button variant="contained" disabled={saving} onClick={handleCreate}>
            {active ? "GỬI THÔNG BÁO" : "LƯU THÔNG BÁO"}
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
          Danh sách thông báo
        </Typography>

        {loading ? (
          <CircularProgress />
        ) : items.length === 0 ? (
          <Typography>Chưa có thông báo</Typography>
        ) : (
          <Stack spacing={2}>
            {items.map((item) => (
              <Box
                key={item.id}
                sx={{
                  p: 2,
                  borderRadius: 2,
                  border: "1px solid #eee",
                  backgroundColor: item.isActive
                    ? "rgba(46,125,50,0.05)"
                    : "rgba(0,0,0,0.03)",
                }}
              >
                <Typography sx={{ fontWeight: 600 }}>{item.title}</Typography>

                <Typography
                  variant="body2"
                  sx={{ mt: 0.5, whiteSpace: "pre-line", ...(!expanded[item.id] ? { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}
                >
                  {item.message}
                </Typography>

                <Box sx={{ mt: 0.5 }}>
                  <Button aria-expanded={Boolean(expanded[item.id])} onClick={() => setExpanded(current => ({ ...current, [item.id]: !current[item.id] }))}>{expanded[item.id] ? "Thu gọn" : "Xem thêm"}</Button>
                </Box>
                <Box sx={{ mt: 1, display: "flex", justifyContent: { xs: "flex-start", sm: "flex-end" } }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <FormControlLabel sx={{ m: 0 }} control={<Switch disabled={saving || item.isPinRequired} checked={Boolean(item.isPinnedByDefault)} onChange={() => handlePin(item)} />} label="Ghim mặc định" />
                    <FormControlLabel sx={{ m: 0 }} control={<Switch disabled={saving} checked={Boolean(item.isPinRequired)} onChange={() => handlePinRequired(item)} />} label="Ghim bắt buộc" />
                  </Stack>
                </Box>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1 }}>
                  <TextField size="small" type="number" label="Ưu tiên ghim" value={priorityDraft[item.id] ?? item.pinOrder ?? 0} onChange={e => setPriorityDraft(current => ({ ...current, [item.id]: e.target.value }))} inputProps={{ min: 0, max: 9999, step: 1 }} />
                  <Button disabled={saving} onClick={() => handlePrioritySave(item)}>Lưu thứ tự ghim</Button>
                  <Typography variant="caption">Số lớn hơn hiển thị trước trong nhóm ghim.</Typography>
                </Stack>
                <Divider sx={{ my: 1 }} />

                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  justifyContent="space-between"
                  alignItems={{ xs: "flex-start", sm: "center" }}
                >
                  <Typography variant="caption">
                    {item.isActive ? "Đang hoạt động" : "Đã tắt"}
                  </Typography>

                  <FormControlLabel
                    sx={{ m: 0 }}
                    control={
                      <Switch
                        disabled={saving}
                        checked={item.isActive}
                        onChange={() => handleToggle(item)}
                      />
                    }
                    label="Bật/Tắt"
                  />
                  <Button color="error" disabled={saving} onClick={() => handleDelete(item)}>Xoá</Button>
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
      </Paper>

      <Snackbar
        open={snack.open}
        autoHideDuration={3000}
        onClose={() => setSnack({ ...snack, open: false })}
      >
        <Alert severity={snack.type} variant="filled">
          {snack.text}
        </Alert>
      </Snackbar>
    </Box>
  );
}
