package com.wipro.banking;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.*;

@RestController @RequestMapping("/api")
class BankingController {
 private final CustomerRepository customers; private final AccountRepository accounts; private final TransactionRepository transactions; private final BeneficiaryRepository beneficiaries; private final PasswordEncoder encoder; private final JwtService jwt;
 BankingController(CustomerRepository c,AccountRepository a,TransactionRepository t,BeneficiaryRepository b,PasswordEncoder e,JwtService j){customers=c;accounts=a;transactions=t;beneficiaries=b;encoder=e;jwt=j;}
 record RegisterRequest(@NotBlank @Size(min=2,max=80) String fullName,@Email @NotBlank String email,@NotBlank @Size(min=8,max=72) String password,@NotBlank String accountType,@NotNull @DecimalMin("0.00") @DecimalMax("1000000.00") BigDecimal initialDeposit){}
 record LoginRequest(@Email @NotBlank String email,@NotBlank String password){}
 record MoneyRequest(@NotNull @DecimalMin("0.01") @DecimalMax("1000000.00") BigDecimal amount,@Size(max=120) String description){}
 record TransferRequest(@NotBlank String fromAccount,@NotBlank String toAccount,@NotNull @DecimalMin("0.01") @DecimalMax("1000000.00") BigDecimal amount,@Size(max=120) String description){}
 record BeneficiaryRequest(@NotBlank String name,@NotBlank String accountNumber,@NotBlank String bankName){}
 @PostMapping("/auth/register") ResponseEntity<?> register(@Valid @RequestBody RegisterRequest r){String email=r.email().trim().toLowerCase();if(customers.findByEmail(email).isPresent())throw new ResponseStatusException(HttpStatus.CONFLICT,"This email is already registered");Customer c=customers.save(new Customer(r.fullName().trim(),email,encoder.encode(r.password())));BankAccount a=accounts.save(new BankAccount(newAccountNumber(),c.fullName,r.accountType(),r.initialDeposit(),email));return ResponseEntity.status(201).body(Map.of("message","Registration successful","token",jwt.create(email,c.role),"name",c.fullName,"accountNumber",a.accountNumber));}
 @PostMapping("/auth/login") Map<String,Object> login(@Valid @RequestBody LoginRequest r){String email=r.email().trim().toLowerCase();Customer c=customers.findByEmail(email).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid email or password"));if(!encoder.matches(r.password(),c.password))throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid email or password");return Map.of("token",jwt.create(email,c.role),"name",c.fullName,"email",c.email,"role",c.role);}
 @GetMapping("/me") Map<String,Object> me(Authentication auth){Customer c=customer(auth);return Map.of("id",c.id,"fullName",c.fullName,"email",c.email,"role",c.role);}
@GetMapping("/accounts")
List<Map<String,Object>> myAccounts(Authentication auth) {
    return accounts.findByOwnerEmailOrderByIdAsc(email(auth))
        .stream()
        .map(a -> {
            Map<String,Object> account = new HashMap<>();
            account.put("id", a.id);
            account.put("accountNumber", a.accountNumber);
            account.put("accountHolder", a.accountHolder);
            account.put("accountType", a.accountType);
            account.put("balance", a.balance);
            account.put("status", a.status);
            return account;
        })
        .toList();
}
 @PostMapping("/accounts") ResponseEntity<?> createAccount(Authentication auth,@RequestBody Map<String,String> r){String e=email(auth);Customer c=customer(auth);String type=r.getOrDefault("accountType","SAVINGS");if(!Set.of("SAVINGS","CURRENT").contains(type))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid account type");BankAccount a=accounts.save(new BankAccount(newAccountNumber(),c.fullName,type,BigDecimal.ZERO,e));return ResponseEntity.status(201).body(a);}
 @GetMapping("/transactions") List<BankTransaction> history(Authentication auth){return transactions.findTop100ByOwnerEmailOrderByCreatedAtDesc(email(auth));}
 @PostMapping("/accounts/{id}/deposit") @Transactional Map<String,Object> deposit(@PathVariable Long id,@Valid @RequestBody MoneyRequest r,Authentication auth){BankAccount a=ownedAccount(id,auth);a.balance=a.balance.add(r.amount());accounts.save(a);return tx("DEPOSIT",null,a.accountNumber,r.amount(),desc(r,"Cash deposit"),email(auth));}
 @PostMapping("/accounts/{id}/withdraw") @Transactional Map<String,Object> withdraw(@PathVariable Long id,@Valid @RequestBody MoneyRequest r,Authentication auth){BankAccount a=ownedAccount(id,auth);ensureFunds(a,r.amount());a.balance=a.balance.subtract(r.amount());accounts.save(a);return tx("WITHDRAWAL",a.accountNumber,null,r.amount(),desc(r,"Cash withdrawal"),email(auth));}
 @PostMapping("/transfers") @Transactional Map<String,Object> transfer(@Valid @RequestBody TransferRequest r,Authentication auth){String e=email(auth);if(r.fromAccount().equals(r.toAccount()))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose a different destination account");BankAccount from=accounts.findByAccountNumber(r.fromAccount()).filter(a->a.ownerEmail.equals(e)).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Your source account was not found"));BankAccount to=accounts.findByAccountNumber(r.toAccount()).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Destination account was not found"));ensureFunds(from,r.amount());from.balance=from.balance.subtract(r.amount());to.balance=to.balance.add(r.amount());accounts.saveAll(List.of(from,to));tx("TRANSFER_SENT",from.accountNumber,to.accountNumber,r.amount(),desc(r,"Fund transfer"),e);if(!to.ownerEmail.equals(e))tx("TRANSFER_RECEIVED",from.accountNumber,to.accountNumber,r.amount(),desc(r,"Fund transfer"),to.ownerEmail);return Map.of("message","Transfer completed","reference","TXN"+UUID.randomUUID().toString().replace("-","").substring(0,12),"amount",r.amount());}
 @GetMapping("/beneficiaries") List<Beneficiary> listBeneficiaries(Authentication a){return beneficiaries.findByOwnerEmail(email(a));}
 @PostMapping("/beneficiaries") ResponseEntity<?> addBeneficiary(@Valid @RequestBody BeneficiaryRequest r,Authentication a){if(accounts.findByAccountNumber(r.accountNumber()).isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Bank account number not found");return ResponseEntity.status(201).body(beneficiaries.save(new Beneficiary(r.name(),r.accountNumber(),r.bankName(),email(a))));}
 @DeleteMapping("/beneficiaries/{id}") ResponseEntity<?> deleteBeneficiary(@PathVariable Long id,Authentication a){Beneficiary b=beneficiaries.findByIdAndOwnerEmail(id,email(a)).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Beneficiary not found"));beneficiaries.delete(b);return ResponseEntity.noContent().build();}
 private Customer customer(Authentication a){return customers.findByEmail(email(a)).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED));}
 private String email(Authentication a){return a.getName();}
 private BankAccount ownedAccount(Long id,Authentication a){return accounts.findByIdAndOwnerEmail(id,email(a)).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Account not found"));}
 private void ensureFunds(BankAccount a,BigDecimal n){if(a.balance.compareTo(n)<0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Insufficient balance");}
 private String desc(MoneyRequest r,String d){return r.description()==null||r.description().isBlank()?d:r.description();} private String desc(TransferRequest r,String d){return r.description()==null||r.description().isBlank()?d:r.description();}
 private Map<String,Object> tx(String type,String from,String to,BigDecimal amount,String description,String owner){BankTransaction t=transactions.save(new BankTransaction("TXN"+UUID.randomUUID().toString().replace("-","").substring(0,14),type,from,to,amount,description,owner));return Map.of("reference",t.reference,"type",type,"amount",amount,"createdAt",t.createdAt);}
 private String newAccountNumber(){SecureRandom r=new SecureRandom();String n;do{n="10"+String.format("%010d",r.nextLong(1_000_000_000L));}while(accounts.findByAccountNumber(n).isPresent());return n;}
}
