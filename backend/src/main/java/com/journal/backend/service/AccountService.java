package com.journal.backend.service;

import com.journal.backend.dto.AccountDto;
import com.journal.backend.dto.ImportRequest;
import com.journal.backend.dto.ImportResult;
import com.journal.backend.dto.TradeRequest;
import com.journal.backend.exception.ResourceNotFoundException;
import com.journal.backend.mapper.TradeMapper;
import com.journal.backend.model.Account;
import com.journal.backend.model.Trade;
import com.journal.backend.model.User;
import com.journal.backend.repository.AccountRepository;
import com.journal.backend.repository.TradeAttachmentRepository;
import com.journal.backend.repository.TradeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AccountService {

    private final AccountRepository accountRepository;
    private final TradeRepository tradeRepository;
    private final TradeAttachmentRepository attachmentRepository;
    private final UserService userService;
    private final FileUploadService fileUploadService;
    private final TradeMapper tradeMapper;

    @Transactional(readOnly = true)
    public List<AccountDto> list(String email) {
        return accountRepository.findAllByUserIdOrderByName(userService.getByEmail(email).getId())
                .stream().map(this::toDto).toList();
    }

    @Transactional
    public AccountDto updateBalance(String email, UUID id, Double initialBalance) {
        Account account = getAccount(email, id);
        account.setInitialBalance(initialBalance);
        return toDto(account);
    }

    /** Creates the account on first use. Trades it already holds, matched by external id, are skipped. */
    @Transactional
    public ImportResult importTrades(String email, ImportRequest request) {
        User user = userService.getByEmail(email);
        String name = request.accountName().trim();
        Account account = accountRepository.findByUserIdAndName(user.getId(), name)
                .orElseGet(() -> accountRepository.save(Account.builder()
                        .user(user).name(name).initialBalance(request.initialBalance()).build()));

        Set<String> known = tradeRepository.findExternalIdsByAccountId(account.getId());
        List<Trade> added = new ArrayList<>();
        for (TradeRequest row : request.trades()) {
            if (row.getExternalId() != null && !known.add(row.getExternalId())) continue;
            Trade trade = tradeMapper.toEntity(user, row, null);
            trade.setAccount(account);
            trade.setExternalId(row.getExternalId());
            added.add(trade);
        }
        tradeRepository.saveAll(added);
        return new ImportResult(toDto(account), added.size(), request.trades().size() - added.size());
    }

    /** Also deletes the account's trades and their screenshots. */
    @Transactional
    public void delete(String email, UUID id) throws IOException {
        Account account = getAccount(email, id);
        for (String url : attachmentRepository.findUrlsByAccountId(id)) {
            fileUploadService.deleteFile(url);
        }
        accountRepository.delete(account);
    }

    private Account getAccount(String email, UUID id) {
        return accountRepository.findByIdAndUserId(id, userService.getByEmail(email).getId())
                .orElseThrow(() -> new ResourceNotFoundException("Account", id));
    }

    private AccountDto toDto(Account account) {
        return new AccountDto(account.getId(), account.getName(), account.getInitialBalance());
    }
}
