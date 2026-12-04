include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-datax
PKG_VERSION:=0.1.0
PKG_RELEASE:=1
PKG_LICENSE:=MIT
PKG_MAINTAINER:=Yasith200109

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-datax
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=DataX - Data Usage Monitor
  DEPENDS:=+luci-base +vnstat2 +nlbwmon +ucode
  PKGARCH:=all
endef

define Package/luci-app-datax/description
 Lightweight LuCI WAN data usage and LAN device monitor.
endef

define Build/Compile
endef

define Package/luci-app-datax/install
	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) ./root/etc/config/datax $(1)/etc/config/datax
	$(INSTALL_DIR) $(1)/usr/libexec
	$(INSTALL_BIN) ./root/usr/libexec/datax $(1)/usr/libexec/datax
	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./root/usr/share/luci/menu.d/luci-app-datax.json $(1)/usr/share/luci/menu.d/luci-app-datax.json
	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./root/usr/share/rpcd/acl.d/luci-app-datax.json $(1)/usr/share/rpcd/acl.d/luci-app-datax.json
	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/datax
	$(INSTALL_DATA) ./root/www/luci-static/resources/view/datax/dashboard.js $(1)/www/luci-static/resources/view/datax/dashboard.js
	$(INSTALL_DATA) ./root/www/luci-static/resources/view/datax/dashboard.css $(1)/www/luci-static/resources/view/datax/dashboard.css
endef

$(eval $(call BuildPackage,luci-app-datax))
