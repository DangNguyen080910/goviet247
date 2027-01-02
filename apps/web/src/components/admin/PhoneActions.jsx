import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from "@mui/material";
import { adminPhoneLinks } from "../../../../api/src/shared/adminPhoneLinks.js";
import CopyValue from "./CopyValue";

export default function PhoneActions({ phone }) {
  const [target, setTarget] = useState(null);
  const links = adminPhoneLinks(phone);
  if (!links) return null;
  const close = () => setTarget(null);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", verticalAlign: "middle", gap: 4 }}
      onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
      <CopyValue value={links.value} label="số điện thoại" />
      {links.tel && (
        <Button type="button" size="small" aria-label={`Gọi ${links.value}`}
          sx={{ minWidth: 44, minHeight: 32, textTransform: "none", color: "#046441",
            bgcolor: "#dcfce7", "&:hover": { bgcolor: "#bbf7d0" } }}
          onClick={event => { event.stopPropagation(); setTarget(links); }}>
          Gọi
        </Button>
      )}
      {target && (
        <Dialog open onClose={close} aria-label={`Gọi ${target.value}`} maxWidth="xs">
          <DialogTitle>Gọi {target.value}</DialogTitle>
          <DialogContent>
            <Stack spacing={1.5}>
              <Button variant="contained" href={target.zalo} target="_blank" rel="noopener noreferrer" onClick={close}>Gọi Zalo</Button>
              <Button variant="outlined" href={target.tel} onClick={close}>Gọi thường</Button>
              <small>Trong Zalo, mở liên hệ rồi bấm biểu tượng gọi. Gọi thường cần thiết bị có ứng dụng gọi điện.</small>
            </Stack>
          </DialogContent>
          <DialogActions><Button type="button" onClick={close}>Hủy</Button></DialogActions>
        </Dialog>
      )}
    </span>
  );
}
