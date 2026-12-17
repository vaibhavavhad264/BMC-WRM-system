function formatIST(date = new Date(), lang = 'en') {
  const locale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
  return new Date(date).toLocaleString(locale, {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_LABELS = {
  en: {
    Submitted: 'Submitted',
    Verified: 'Verified',
    'In Progress': 'In Progress',
    Resolved: 'Resolved',
    Rejected: 'Rejected',
  },
  hi: {
    Submitted: 'दर्ज की गई',
    Verified: 'सत्यापित',
    'In Progress': 'कार्य प्रगति पर है',
    Resolved: 'समाधान हो गया',
    Rejected: 'अस्वीकृत',
  },
  mr: {
    Submitted: 'नोंदवली',
    Verified: 'पडताळणी पूर्ण',
    'In Progress': 'काम सुरू आहे',
    Resolved: 'तक्रार निकाली काढली',
    Rejected: 'नाकारली',
  },
};

const APP_STRINGS = {
  en: {
    brand: 'Mumbai Water Resource Management System',
    tagline: 'Smarter Water Management. Sustainable Mumbai.',
    hello: 'Hello',
    refLabel: 'Reference No.',
    statusLabel: 'Current Status',
    wardLabel: 'Ward',
    dateLabel: 'Updated At',
    viewComplaint: 'View Complaint',
    viewDashboard: 'View Dashboard',
    footer: 'Mumbai Water Resource Management System · Civic Monitoring & Citizen Services',
  },
  hi: {
    brand: 'मुंबई जल संसाधन प्रबंधन प्रणाली',
    tagline: 'स्मार्ट जल प्रबंधन। टिकाऊ मुंबई।',
    hello: 'नमस्ते',
    refLabel: 'शिकायत संख्या',
    statusLabel: 'वर्तमान स्थिति',
    wardLabel: 'वार्ड',
    dateLabel: 'अद्यतन समय',
    viewComplaint: 'शिकायत देखें',
    viewDashboard: 'डैशबोर्ड देखें',
    footer: 'मुंबई जल संसाधन प्रबंधन प्रणाली · नागरिक जल सेवा मंच',
  },
  mr: {
    brand: 'मुंबई जलसंपदा व्यवस्थापन प्रणाली',
    tagline: 'स्मार्ट पाणी व्यवस्थापन. शाश्वत मुंबई.',
    hello: 'नमस्कार',
    refLabel: 'तक्रार क्रमांक',
    statusLabel: 'सद्यस्थिती',
    wardLabel: 'प्रभाग',
    dateLabel: 'अद्ययावत वेळ',
    viewComplaint: 'तक्रार पहा',
    viewDashboard: 'डॅशबोर्ड पहा',
    footer: 'मुंबई जलसंपदा व्यवस्थापन प्रणाली · नागरी पाणी सेवा मंच',
  },
};

export function renderHtmlEmail({ lang = 'en', recipientName, subject, heading, bodyText, refCode, status, wardCode, actionUrl, actionLabel }) {
  const l = ['en', 'hi', 'mr'].includes(lang) ? lang : 'en';
  const s = APP_STRINGS[l];
  const rawBase = process.env.APP_BASE_URL || process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  const baseUrl = rawBase.split(',')[0].trim().replace(/\/+$/, '');
  const fullActionUrl = actionUrl?.startsWith('http') ? actionUrl : `${baseUrl}${actionUrl || '/dashboard'}`;
  const localizedStatus = status ? (STATUS_LABELS[l]?.[status] || status) : '';

  return `
  <!DOCTYPE html>
  <html lang="${l}">
  <body style="margin:0;padding:0;background-color:#F4F8FC;font-family:'Noto Sans','Noto Sans Devanagari',Arial,sans-serif;color:#0F172A;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background:#0B2545;padding:20px 24px;color:#FFFFFF;">
                <div style="font-size:16px;font-weight:700;">${s.brand}</div>
                <div style="font-size:12px;color:#BAE6FD;margin-top:4px;">${s.tagline}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <h2 style="margin:0 0 12px;font-size:18px;color:#0B2545;">${heading || subject}</h2>
                <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">${s.hello} ${recipientName || ''},</p>
                <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#0F172A;">${bodyText}</p>
                ${
                  refCode || status || wardCode
                    ? `<table width="100%" cellpadding="8" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:13px;margin-bottom:20px;">
                        ${refCode ? `<tr><td style="color:#64748B;width:40%;">${s.refLabel}</td><td style="font-weight:700;color:#0B2545;">${refCode}</td></tr>` : ''}
                        ${wardCode ? `<tr><td style="color:#64748B;">${s.wardLabel}</td><td style="font-weight:600;">${wardCode}</td></tr>` : ''}
                        ${localizedStatus ? `<tr><td style="color:#64748B;">${s.statusLabel}</td><td style="font-weight:700;color:#0284C7;">${localizedStatus}</td></tr>` : ''}
                        <tr><td style="color:#64748B;">${s.dateLabel}</td><td>${formatIST(new Date(), l)}</td></tr>
                      </table>`
                    : ''
                }
                <a href="${fullActionUrl}" style="display:inline-block;background:#0284C7;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:11px 20px;border-radius:8px;">
                  ${actionLabel || (refCode ? s.viewComplaint : s.viewDashboard)}
                </a>
              </td>
            </tr>
            <tr>
              <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 24px;font-size:11px;color:#64748B;">
                ${s.footer}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>`;
}

export function buildNotificationCopy(eventType, data = {}, lang = 'en') {
  const l = ['en', 'hi', 'mr'].includes(lang) ? lang : 'en';
  const code = data.complaintCode || '';
  const ward = data.wardCode || '';
  const reason = data.rejectionReason || '';

  switch (eventType) {
    case 'welcome':
      return {
        en: {
          title: 'Welcome to Mumbai Water Resource Management',
          message: 'Your citizen account is active. You can monitor reservoir levels, check weather updates, and track water complaints.',
          sms: 'Mumbai Water Portal: Your citizen account is now active.',
        },
        hi: {
          title: 'मुंबई जल संसाधन प्रबंधन में आपका स्वागत है',
          message: 'आपका नागरिक खाता सक्रिय है। अब आप जलाशय स्तर, मौसम अपडेट और अपनी शिकायतों की स्थिति देख सकते हैं।',
          sms: 'मुंबई जल पोर्टल: आपका नागरिक खाता सक्रिय हो गया है।',
        },
        mr: {
          title: 'मुंबई जलसंपदा व्यवस्थापन प्रणालीमध्ये स्वागत आहे',
          message: 'तुमचे नागरी खाते सक्रिय झाले आहे. तुम्ही जलाशय पातळी, हवामान व तक्रारींची स्थिती पाहू शकता.',
          sms: 'मुंबई जल पोर्टल: तुमचे नागरी खाते सक्रिय झाले आहे.',
        },
      }[l];

    case 'complaint_submitted':
      return {
        en: {
          title: `Complaint Registered (${code})`,
          message: `Your water issue report in Ward ${ward} has been submitted with reference ${code}.`,
          sms: `Mumbai Water: Complaint ${code} (Ward ${ward}) submitted.`,
        },
        hi: {
          title: `शिकायत दर्ज की गई (${code})`,
          message: `वार्ड ${ward} के लिए आपकी जल शिकायत संख्या ${code} सफलतापूर्वक दर्ज हो गई है।`,
          sms: `मुंबई जल: शिकायत ${code} (वार्ड ${ward}) दर्ज की गई।`,
        },
        mr: {
          title: `तक्रार नोंदवली (${code})`,
          message: `प्रभाग ${ward} मधील तुमची तक्रार क्रमांक ${code} यशस्वीरित्या नोंदवली गेली आहे.`,
          sms: `मुंबई जल: तक्रार ${code} (प्रभाग ${ward}) नोंदवली.`,
        },
      }[l];

    case 'complaint_status': {
      const st = data.status;
      if (st === 'Verified') {
        return {
          en: {
            title: `Complaint Verified (${code})`,
            message: `Complaint ${code} in Ward ${ward} has been verified by a Water Department officer.`,
            sms: `Mumbai Water: Complaint ${code} verified by officer.`,
          },
          hi: {
            title: `शिकायत सत्यापित (${code})`,
            message: `वार्ड ${ward} की शिकायत ${code} जल विभाग अधिकारी द्वारा सत्यापित की गई है।`,
            sms: `मुंबई जल: शिकायत ${code} सत्यापित हुई।`,
          },
          mr: {
            title: `तक्रार पडताळणी पूर्ण (${code})`,
            message: `प्रभाग ${ward} मधील तक्रार ${code} ची अधिकाऱ्यांकडून पडताळणी पूर्ण झाली आहे.`,
            sms: `मुंबई जल: तक्रार ${code} पडताळणी पूर्ण.`,
          },
        }[l];
      }
      if (st === 'In Progress') {
        return {
          en: {
            title: `Work In Progress (${code})`,
            message: `Field action is now in progress for complaint ${code} in Ward ${ward}.`,
            sms: `Mumbai Water: Work in progress for ${code}.`,
          },
          hi: {
            title: `कार्य प्रगति पर है (${code})`,
            message: `वार्ड ${ward} की शिकायत ${code} पर मरम्मत/निरीक्षण कार्य जारी है।`,
            sms: `मुंबई जल: शिकायत ${code} पर कार्य जारी है।`,
          },
          mr: {
            title: `काम सुरू आहे (${code})`,
            message: `प्रभाग ${ward} मधील तक्रार ${code} वर दुरुस्तीचे काम सुरू आहे.`,
            sms: `मुंबई जल: तक्रार ${code} काम सुरू आहे.`,
          },
        }[l];
      }
      if (st === 'Resolved') {
        return {
          en: {
            title: `Complaint Resolved (${code})`,
            message: `Complaint ${code} in Ward ${ward} has been marked Resolved.`,
            sms: `Mumbai Water: Complaint ${code} resolved.`,
          },
          hi: {
            title: `शिकायत का समाधान हुआ (${code})`,
            message: `वार्ड ${ward} की शिकायत ${code} का समाधान कर दिया गया है।`,
            sms: `मुंबई जल: शिकायत ${code} का समाधान हो गया।`,
          },
          mr: {
            title: `तक्रार निकाली काढली (${code})`,
            message: `प्रभाग ${ward} मधील तक्रार ${code} निकाली काढण्यात आली आहे.`,
            sms: `मुंबई जल: तक्रार ${code} निकाली काढली.`,
          },
        }[l];
      }
      if (st === 'Rejected') {
        return {
          en: {
            title: `Complaint Rejected (${code})`,
            message: `Complaint ${code} was marked Rejected. Reason: ${reason || 'See officer notes.'}`,
            sms: `Mumbai Water: Complaint ${code} rejected. Check portal for reason.`,
          },
          hi: {
            title: `शिकायत अस्वीकृत (${code})`,
            message: `शिकायत ${code} अस्वीकृत की गई है। कारण: ${reason || 'अधिकारी टिप्पणी देखें।'}`,
            sms: `मुंबई जल: शिकायत ${code} अस्वीकृत। कारण पोर्टल पर देखें।`,
          },
          mr: {
            title: `तक्रार नाकारली (${code})`,
            message: `तक्रार ${code} नाकारण्यात आली आहे. कारण: ${reason || 'अधिकारी टीप पहा.'}`,
            sms: `मुंबई जल: तक्रार ${code} नाकारली. पोर्टलवर कारण पहा.`,
          },
        }[l];
      }
      return {
        en: { title: `Complaint Update (${code})`, message: `Status updated to ${st}.`, sms: `Mumbai Water: ${code} -> ${st}` },
        hi: { title: `शिकायत अपडेट (${code})`, message: `स्थिति बदलकर ${st} हुई।`, sms: `मुंबई जल: ${code} -> ${st}` },
        mr: { title: `तक्रार अद्ययावत (${code})`, message: `स्थिती ${st} झाली आहे.`, sms: `मुंबई जल: ${code} -> ${st}` },
      }[l];
    }

    case 'officer_assigned':
      return {
        en: {
          title: `New Complaint Assigned (${code})`,
          message: `Complaint ${code} in Ward ${ward} (${data.locality || ''}) requires verification.`,
          sms: `Mumbai Water Staff: ${code} (Ward ${ward}) assigned for review.`,
        },
        hi: {
          title: `नई शिकायत सौंपी गई (${code})`,
          message: `वार्ड ${ward} की शिकायत ${code} निरीक्षण के लिए सौंपी गई है।`,
          sms: `मुंबई जल स्टाफ: शिकायत ${code} (वार्ड ${ward}) जांच हेतु।`,
        },
        mr: {
          title: `नवीन तक्रार नेमली (${code})`,
          message: `प्रभाग ${ward} मधील तक्रार ${code} तपासणीसाठी नेमली आहे.`,
          sms: `मुंबई जल कर्मचारी: तक्रार ${code} (प्रभाग ${ward}) तपासणीसाठी.`,
        },
      }[l];

    case 'critical_alert':
      return {
        en: {
          title: data.title || 'Water Resource Alert',
          message: data.message || 'A configured monitoring threshold was triggered.',
          sms: `Mumbai Water Alert: ${data.title || 'Critical threshold triggered'}.`,
        },
        hi: {
          title: data.title || 'जल संसाधन चेतावनी',
          message: data.message || 'निर्धारित निगरानी सीमा पार हुई है।',
          sms: `मुंबई जल चेतावनी: ${data.title || 'महत्वपूर्ण अलर्ट'}।`,
        },
        mr: {
          title: data.title || 'जलसंपदा इशारा',
          message: data.message || 'निर्धारित निरीक्षण मर्यादा ओलांडली आहे.',
          sms: `मुंबई जल इशारा: ${data.title || 'महत्त्वाची सूचना'}.`,
        },
      }[l];

    default:
      return {
        en: { title: data.title || 'System Notification', message: data.message || '', sms: data.message || '' },
        hi: { title: data.title || 'प्रणाली सूचना', message: data.message || '', sms: data.message || '' },
        mr: { title: data.title || 'प्रणाली सूचना', message: data.message || '', sms: data.message || '' },
      }[l];
  }
}
